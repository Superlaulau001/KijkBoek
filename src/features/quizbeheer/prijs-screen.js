// De twee kaartjes van de winnaar, in het venster van de week: wat hij invulde (om over te nemen op de site van de bioscoop), het gesprek met hem, en de
// schermafbeeldingen kiezen en sturen. Alleen tekenen.
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { button } from '../../ui/button.js';
import { sectieKop } from '../../ui/balk.js';
import { svg } from '../../ui/icon.js';
import { doorgeven, huidigePrijs, volgendeWinnaar } from './taken.js';
import { nu } from './logic.js';
import { titelVan, zonderTitel } from './films.js';
import { plaatje } from './kaartje.js';
import { dagTekst, hoofd, klokTekst, losseDag } from './tijd.js';
import { naamTekst, naamVan, tk } from './woorden.js';
import { attr, foutVan, uitklap, zekerKnop } from './delen.js';

/** Zoveel plaatjes passen er in één bericht (de server bewaakt het ook). */
export const MAX_BEELDEN = 4;

// ---------- wat hij invulde ----------
/** [veld, hoe het heet, wat er staat]: gewone tekst, dus nog niet veilig voor html. Zolang de naam van een film nog komt, staat er niets. */
export function keuzeVan(p) {
  const film = id => titelVan(id) || (zonderTitel(id) ? tk('prijs.filmNr', { nr: id }) : '');
  return [
    ['film', tk('prijs.film'), film(p.filmId)], ...(p.film2Id ? [['film2', tk('prijs.film2'), film(p.film2Id)]] : []),
    ['bioscoop', tk('prijs.bioscoop'), maskeer(p.bioscoop)], ['dag', tk('prijs.dag'), hoofd(losseDag(p.dag))], ['deel', tk('prijs.deel'), tk('dagdeel.' + p.dagdeel)]
  ];
}
/** Elke regel is een knop die hem kopieert. */
function keuzeRij([veld, label, waarde]) {
  const wat = `<span class="qbwat"><small>${label}</small><b>${esc(waarde) || tk('laden')}</b></span>`;
  return waarde ? `<button class="qbrij qbgroot" ${attr('qb-kopie', veld)}>${wat}<span class="qbhoe">${tk('prijs.kopieer')}</span></button>` : `<div class="qbrij qbgroot">${wat}</div>`;
}
function keuzeDeel(p) {
  const rijen = keuzeVan(p), alles = rijen.every(r => r[2]) ? `<button data-act="qbKopieAlles">${tk('prijs.alles')}</button>` : '';
  return sectieKop(tk('prijs.kop'), alles) + rijen.map(keuzeRij).join('');
}

// ---------- de kaartjes ----------
const beeldRij = (beelden, knop) => `<ul class="qbbeelden">${beelden.map((b, i) => `<li><img src="${b}" alt="${tk('prijs.beeld', { n: i + 1 })}">${knop ? `<button data-qb-beeld-weg="${i}" aria-label="${tk('prijs.beeldWeg', { n: i + 1 })}">${svg('x', 2.6)}</button>` : ''}</li>`).join('')}</ul>`;
/** Kiezen en sturen. Het kiezen is een echt bestandsveld, zodat de foto's van je iPhone opengaan. */
function stuurDeel(d, p) {
  const er = d.beelden || [], v = { naam: naamVan(p), n: er.length }, kies = er.length < MAX_BEELDEN ? `<label class="btn${er.length ? '' : ' pri'}">${d.openen ? tk('bezig') : tk(er.length ? 'prijs.nogEen' : 'prijs.kies')}<input class="vo" type="file" accept="image/*" multiple id="qb-beeld"></label>` : '';
  const stuur = er.length ? zekerKnop(d, 'zekerStuur', { act: 'qbStuurBeelden', label: tk('prijs.stuur', v), zeker: tk('prijs.stuurZeker', v), uitleg: tk('prijs.stuurUitleg', v), variant: 'pri' }) : '';
  return `${sectieKop(tk('prijs.kaartjes'))}<p class="small">${tk(p.stand === 'gestuurd' ? 'prijs.vervangt' : 'prijs.kiesUitleg')}</p>${er.length ? beeldRij(er.map(b => b.url), true) : ''}<div class="acts">${stuur}${kies}</div>${foutVan(d, 'zekerStuur', 'openen')}`;
}

// ---------- het gesprek ----------
/** Een bericht. Wat jij als Fillem schreef staat rechts, zoals in elk gesprek. */
function bericht(b, i, alle) {
  const zelfde = x => x && x.vanFillem === b.vanFillem, dag = x => dagTekst(x.moment, nu()), nieuweDag = !i || dag(alle[i - 1]) !== dag(b), eerst = nieuweDag || !zelfde(alle[i - 1]), eind = !zelfde(alle[i + 1]) || dag(alle[i + 1]) !== dag(b);
  const klas = `gb${b.vanFillem ? ' jij' : ''}${eerst ? ' eerst' : ''}${eind ? ' eind' : ''}`, tekst = b.vanFillem ? b.tekst : maskeer(b.tekst);
  return `${nieuweDag ? `<li class="gdag">${hoofd(dag(b))}</li>` : ''}<li class="${klas}"><div>${tekst ? `<p class="gbub">${esc(tekst)}</p>` : ''}${eind ? `<small class="qbklok">${klokTekst(b.moment)}</small>` : ''}</div></li>`;
}
/** Het gesprek met een winnaar. d.tekst[prijs] = wat je aan het schrijven bent. */
function gesprekDeel(d, p) {
  const tekst = d.tekst?.[p.id] || '', veld = 'qb-antw-' + p.id;
  return `${sectieKop(tk('prijs.gesprek', { naam: naamVan(p) }))}<div class="gesprek qbgesprek"><ol>${p.berichten.map(bericht).join('')}</ol></div>
    <div class="ginvoer"><textarea id="${veld}" ${attr('qb-antwoord', p.id)} rows="1" maxlength="2000" placeholder="${tk('prijs.schrijf')}" aria-label="${tk('prijs.schrijf')}">${esc(tekst)}</textarea>
    <button class="gstuur" ${attr('qb-stuur', p.id)} aria-label="${t('chat.stuur')}" aria-disabled="${!tekst.trim()}">${svg('stuur', 2.4)}</button></div>${foutVan(d, 'praat-' + p.id)}`;
}

// ---------- opnieuw invullen en doorgeven ----------
const heropenDeel = (d, p) => zekerKnop(d, 'zekerOpen', { act: 'qbHeropen', label: tk('prijs.heropen'), zeker: tk('prijs.heropenZeker'), uitleg: tk('prijs.heropenUitleg', { naam: naamVan(p) }), variant: '' }) + foutVan(d, 'zekerOpen');
function doorDeel(d, heel) {
  const kan = doorgeven(heel), v = volgendeWinnaar(heel), p = huidigePrijs(heel);
  if (kan === 'ja') return `<div class="acts">${zekerKnop(d, 'zekerDoor', { act: 'qbGeefDoor', label: tk('prijs.door', { naam: naamTekst(v) }), zeker: tk('prijs.doorZeker'), uitleg: tk('prijs.doorUitleg', { naam: hoofd(naamVan(v)), plek: v.plek }), variant: 'pri' })}</div>${foutVan(d, 'zekerDoor')}`;
  return kan === 'niemand' && (!p || p.stand === 'voorbij') ? `<p class="small">${tk('prijs.niemand')}</p>` : '';
}
/** Alles over de kaartjes van deze week. d = het venster quizWeek. */
export function prijsDeel(d, q, heel) {
  const [p, ...eerder] = heel.prijzen; if (!p) return doorDeel(d, heel);
  const gekozen = p.stand === 'ingevuld' || p.stand === 'gestuurd', opgestuurd = p.stand === 'gestuurd' && p.beelden.length ? `${sectieKop(tk('prijs.verstuurd'))}${beeldRij(p.beelden.map(plaatje).filter(Boolean))}` : '';
  const kiezen = p.stand === 'ingevuld' ? stuurDeel(d, p) : p.stand === 'gestuurd' ? uitklap('qbAndere', tk('prijs.andere'), d.andere) + (d.andere ? stuurDeel(d, p) : '') : '';
  return `${doorDeel(d, heel)}${gekozen && p.dag ? keuzeDeel(p) : ''}${kiezen}${opgestuurd}${gesprekDeel(d, p)}${p.stand === 'ingevuld' ? `<div class="acts">${heropenDeel(d, p)}</div>` : ''}
    ${eerder.map(e => { const open = d.eerder === e.id; return `<button class="qbmeer" ${attr('qb-eerder', e.id)} aria-expanded="${open}"><b>${tk('prijs.eerder', { naam: naamVan(e) })}</b>${svg(open ? 'up' : 'down', 2)}</button>${open ? gesprekDeel(d, e) : ''}` }).join('')}`;
}
