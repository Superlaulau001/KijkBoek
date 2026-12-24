// De twee kaartjes van de winnaar, in het venster van de week: wat hij invulde (om over te nemen op de site van de bioscoop), het gesprek met hem, en de
// schermafbeeldingen kiezen en sturen. Alleen tekenen.
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { button } from '../../ui/button.js';
import { sectieKop } from '../../ui/balk.js';
import { svg } from '../../ui/icon.js';
import { prijsStand, volgendeWinnaar, winnaarEruit } from './taken.js';
import { nu } from './logic.js';
import { titelVan, zonderTitel } from './films.js';
import { plaatje } from './kaartje.js';
import { dagTekst, hoofd, inNederland, klokTekst, losseDag, plusDagen, tijdstip, totWanneer } from './tijd.js';
import { naamTekst, naamVan, tk } from './woorden.js';
import { attr, foutVan, uitklap, zekerKnop } from './delen.js';

/** Zoveel plaatjes passen er in één bericht (de server bewaakt het ook). */
export const MAX_BEELDEN = 4;

// ---------- wat hij invulde ----------
/** [veld, hoe het heet, wat er staat]: gewone tekst, dus nog niet veilig voor html. Zolang de naam van een film nog komt, staat er niets. */
export function keuzeVan(p) {
  const film = id => titelVan(id) || (zonderTitel(id) ? tk('prijs.filmNr', { nr: id }) : '');
  return [
    ['film', tk('prijs.film'), film(p.filmId)],
    ...(p.film2Id ? [['film2', tk('prijs.film2'), film(p.film2Id)]] : []),
    ['bioscoop', tk('prijs.bioscoop'), maskeer(p.bioscoop)],
    ['dag', tk('prijs.dag'), hoofd(losseDag(p.dag))],
    ['deel', tk('prijs.deel'), tk('dagdeel.' + p.dagdeel)]
  ];
}
/** Elke regel is een knop die hem kopieert. */
function keuzeRij([veld, label, waarde]) {
  const wat = `<span class="qbwat"><small>${label}</small><b>${esc(waarde) || tk('laden')}</b></span>`;
  if (!waarde) return `<div class="qbrij qbgroot">${wat}</div>`;
  return `<button class="qbrij qbgroot" ${attr('qb-kopie', veld)}>${wat}<span class="qbhoe">${tk('prijs.kopieer')}</span></button>`;
}
function keuzeDeel(p) {
  const rijen = keuzeVan(p), alles = rijen.every(r => r[2]) ? `<button data-act="qbKopieAlles">${tk('prijs.alles')}</button>` : '';
  return sectieKop(tk('prijs.kop'), alles) + rijen.map(keuzeRij).join('');
}

// ---------- de kaartjes ----------
/** weg: met een kruisje, om een plaatje toch niet te sturen. */
function beeldRij(beelden, weg) {
  const kruis = i => `<button data-qb-beeld-weg="${i}" aria-label="${tk('prijs.beeldWeg', { n: i + 1 })}">${svg('x', 2.6)}</button>`;
  return `<ul class="qbbeelden">${beelden.map((b, i) => `<li><img src="${b}" alt="${tk('prijs.beeld', { n: i + 1 })}">${weg ? kruis(i) : ''}</li>`).join('')}</ul>`;
}
/** Kiezen en sturen. Het kiezen is een echt bestandsveld, zodat de foto's van je iPhone opengaan. eerst: dit is wat er nu moet gebeuren. */
function stuurDeel(d, p, eerst = false) {
  const er = d.beelden || [], v = { naam: naamVan(p), n: er.length }, woord = d.openen ? 'bezig' : er.length ? 'prijs.nogEen' : 'prijs.kies';
  const veld = '<input class="vo" type="file" accept="image/*" multiple id="qb-beeld">';
  const kies = er.length < MAX_BEELDEN ? `<label class="btn${eerst && !er.length ? ' pri' : ''}">${tk(woord)}${veld}</label>` : '';
  const stuur = er.length ? zekerKnop(d, 'zekerStuur', {
    act: 'qbStuurBeelden', label: tk('prijs.stuur', v), zeker: tk('prijs.stuurZeker', v), uitleg: tk('prijs.stuurUitleg', v), variant: 'pri'
  }) : '';
  return `<p class="small">${tk(p.stand === 'gestuurd' ? 'prijs.vervangt' : 'prijs.kiesUitleg')}</p>${er.length ? beeldRij(er.map(b => b.url), true) : ''}
    <div class="acts">${stuur}${foutVan(d, 'zekerStuur')}${kies}</div>${foutVan(d, 'openen')}`;
}
/** Dezelfde knoppen, ingeklapt: als het invulkaartje nog leeg is maar jullie het in het gesprek al eens zijn, of voor andere kaartjes dan die er al waren. */
const stuurOok = (d, p) => uitklap('qbAndere', tk(p.stand === 'gestuurd' ? 'prijs.andere' : 'prijs.toch'), d.andere) + (d.andere ? stuurDeel(d, p) : '');

// ---------- het gesprek ----------
/** Een bericht. Wat jij als Fillem schreef staat rechts, zoals in elk gesprek. */
function bericht(b, i, alle) {
  const dag = x => dagTekst(x.moment, nu()), hoortBij = x => x && x.vanFillem === b.vanFillem && dag(x) === dag(b);
  const nieuweDag = !i || dag(alle[i - 1]) !== dag(b), eind = !hoortBij(alle[i + 1]), tekst = b.vanFillem ? b.tekst : maskeer(b.tekst);
  const klas = ['gb', b.vanFillem ? 'jij' : '', hoortBij(alle[i - 1]) ? '' : 'eerst', eind ? 'eind' : ''].filter(Boolean).join(' ');
  return `${nieuweDag ? `<li class="gdag">${hoofd(dag(b))}</li>` : ''}
    <li class="${klas}"><div>${tekst ? `<p class="gbub">${esc(tekst)}</p>` : ''}${eind ? `<small class="qbklok">${klokTekst(b.moment)}</small>` : ''}</div></li>`;
}
/** Het gesprek met een winnaar. d.tekst[prijs] = wat je aan het schrijven bent. */
function gesprekDeel(d, p) {
  const tekst = d.tekst?.[p.id] || '', schrijf = tk('prijs.schrijf');
  return `<div class="gesprek qbgesprek"><ol>${p.berichten.map(bericht).join('')}</ol></div>
    <div class="ginvoer"><textarea id="qb-antw-${p.id}" ${attr('qb-antwoord', p.id)} rows="1" maxlength="2000" placeholder="${schrijf}"
      aria-label="${schrijf}">${esc(tekst)}</textarea>
    <button class="gstuur" ${attr('qb-stuur', p.id)} aria-label="${t('chat.stuur')}" aria-disabled="${!tekst.trim()}">${svg('stuur', 2.4)}</button></div>
    ${foutVan(d, 'praat-' + p.id)}`;
}

// ---------- opnieuw invullen en doorgeven ----------
/** Het kaartje weer openzetten: omdat er iets niet kan (de film draait daar niet), of omdat de winnaar te laat was. Dan is er minstens drie dagen de tijd. */
function heropenDeel(d, p) {
  const soort = p.stand === 'voorbij' ? 'meerTijd' : 'heropen', tot = Math.max(p.tot, tijdstip(plusDagen(inNederland(nu()).dag, 3), '23:59'));
  const uitleg = tk(`prijs.${soort}Uitleg`, { naam: hoofd(naamVan(p)), tot: totWanneer(tot, nu()) });
  const knop = zekerKnop(d, 'zekerOpen', { act: 'qbHeropen', label: tk('prijs.' + soort), zeker: tk('prijs.heropenZeker'), uitleg, variant: '' });
  return `<div class="acts">${knop}</div>${foutVan(d, 'zekerOpen')}`;
}
function doorDeel(d, heel) {
  const kan = prijsStand(heel.week, nu(), heel), v = volgendeWinnaar(heel);
  if (kan === 'stil' || kan === 'eruit') return `<p class="small">${tk('prijs.niemand')}</p>`;
  if (kan !== 'door') return '';
  const uitleg = tk('prijs.doorUitleg', { naam: hoofd(naamVan(v)), plek: v.plek }), label = tk('prijs.door', { naam: naamTekst(v) });
  const knop = zekerKnop(d, 'zekerDoor', { act: 'qbGeefDoor', label, zeker: tk('prijs.doorZeker'), uitleg, variant: 'pri' });
  return `<div class="acts">${knop}</div>${foutVan(d, 'zekerDoor')}`;
}
/** Wie de kaartjes eerder had, met zijn gesprek. */
const eerderDeel = d => p => {
  const open = d.eerder === p.id; return uitklap(attr('qb-eerder', p.id), tk('prijs.eerder', { naam: naamVan(p) }), open) + (open ? gesprekDeel(d, p) : '');
};

/** Alles over de kaartjes van deze week. d = het venster quizWeek. */
export function prijsDeel(d, heel) {
  const [p, ...eerder] = heel.prijzen; if (!p) return doorDeel(d, heel);
  const { stand } = p, mag = stand === 'gestuurd' || !winnaarEruit(heel);   // wie uitgesloten is, krijgt geen kaartjes meer
  return [
    doorDeel(d, heel),
    p.dag && (stand === 'ingevuld' || stand === 'gestuurd') ? keuzeDeel(p) : '',
    mag && stand === 'ingevuld' ? sectieKop(tk('prijs.kaartjes')) + stuurDeel(d, p, true) : '',
    stand === 'gestuurd' ? stuurOok(d, p) + (p.beelden.length ? sectieKop(tk('prijs.verstuurd')) + beeldRij(p.beelden.map(plaatje).filter(Boolean)) : '') : '',
    sectieKop(tk('prijs.gesprek', { naam: naamVan(p) })) + gesprekDeel(d, p),
    mag && (stand === 'ingevuld' || stand === 'voorbij') ? heropenDeel(d, p) : '',
    mag && (stand === 'invullen' || stand === 'voorbij') ? stuurOok(d, p) : '',
    ...eerder.map(eerderDeel(d))
  ].join('');
}
