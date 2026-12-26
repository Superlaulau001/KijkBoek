// De twee kaartjes van de winnaar, in het venster van de week: wat hij invulde (om over te nemen op de site van de bioscoop), het gesprek met hem, en de
// schermafbeeldingen kiezen en sturen. Alleen tekenen.
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { button } from '../../ui/button.js';
import { sectieKop } from '../../ui/balk.js';
import { svg } from '../../ui/icon.js';
import { breedBeeld } from '../film/parts.js';
import { huidigePrijs, magSturen, openBerichten, prijsStand, schreef, volgendeWinnaar } from './taken.js';
import { nu, stand } from './logic.js';
import { titelVan, zonderTitel } from './films.js';
import { plaatje } from './kaartje.js';
import { dagTekst, hoofd, inNederland, klokTekst, losseDag, plusDagen, tijdstip, totWanneer } from './tijd.js';
import { naamTekst, naamVan, tk } from './woorden.js';
import { attr, foutVan, misRegel, uitklap, wachtEven, zekerKnop } from './delen.js';

/** Zoveel plaatjes passen er in één bericht (de server bewaakt het ook). */
export const MAX_BEELDEN = 4;
/** Een lang gesprek begint met de laatste vier berichten. Zijn het er maar iets meer, dan staan ze er gewoon allemaal. */
const LAATSTE = 4, LANG = 6;

// ---------- wat hij invulde ----------
/** De titel van een film als gewone tekst, of '' zolang hij nog komt. */
const film = id => titelVan(id) || (zonderTitel(id) ? tk('prijs.filmNr', { nr: id }) : '');
/** [veld, hoe het heet, wat er staat]: gewone tekst, dus nog niet veilig voor html. Zolang de naam van een film nog komt, staat er niets. */
export function keuzeVan(p) {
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
/** Kaartjes naast elkaar: [{url, fout}]. Het vak staat er al terwijl het plaatje nog komt. weg: met een kruisje, om het toch niet te sturen. */
function beeldRij(beelden, weg = false) {
  const kruis = i => `<button data-qb-beeld-weg="${i}" aria-label="${tk('prijs.beeldWeg', { n: i + 1 })}">${svg('x', 2.6)}</button>`;
  const beeld = (b, i) => (b.url ? `<img src="${b.url}" alt="${tk('prijs.beeld', { n: i + 1 })}">` : b.fout ? '' : tk('laden'));
  return `<ul class="qbbeelden">${beelden.map((b, i) => `<li>${beeld(b, i)}${weg ? kruis(i) : ''}</li>`).join('')}</ul>`;
}
/** Wat er al bij de winnaar is. */
function verstuurdDeel(p) {
  if (!p.beelden.length) return ''; const rij = p.beelden.map(plaatje), fout = rij.find(b => b.fout)?.fout;
  return sectieKop(tk('prijs.verstuurd')) + beeldRij(rij) + (fout ? misRegel(fout, 'qbPlaatjes') : '');
}
/** Waar je ja op zegt als je de kaartjes stuurt of doorgeeft: om welke winnaar het gaat, en wat die nog schreef. p kan er niet zijn: account weg. */
export const stuurVraag = p => (p ? [p.id, ...openBerichten(p).map(b => b.id)].join() : 'niemand');
/** Wat er gebeurt als je nog eens tikt (uitleg). Wacht er een bericht van de winnaar, dan lees je dat hier eerst: misschien wil hij iets anders. Tikte je al twee
 *  keer op deze knop en kwam dat bericht er net tussen (d.weer), dan staat er dat er nog niets gebeurd is (nog). */
function metBericht(d, knop, p, nog, uitleg) {
  const zin = b => [b.filmId ? film(b.filmId) || tk('laden') : '', maskeer(b.tekst)].filter(Boolean).join(': ');
  const tekst = p ? openBerichten(p).map(b => `‘${esc(zin(b))}’`).join(' ') : '', schreef = tekst && tk('prijs.schreefNog', { naam: hoofd(naamVan(p)), tekst });
  return (d.weer === knop ? [nog, schreef] : [schreef, uitleg]).filter(Boolean).join(' ');
}
/** Kiezen en sturen. Het kiezen is een echt bestandsveld, zodat de foto's van je iPhone opengaan. eerst: dit is wat er nu moet gebeuren. */
function stuurDeel(d, p, eerst = false) {
  if (d.zekerStuur !== stuurVraag(p)) delete d.zekerStuur;   // er kwam een bericht bij: dan begint de vraag opnieuw
  const er = d.beelden || [], v = { naam: naamVan(p), n: er.length }, gaat = d.bezig === 'zekerStuur';
  const veld = '<input class="vo" type="file" accept="image/*" multiple id="qb-beeld">', klas = eerst && !er.length ? 'btn pri' : 'btn';
  // zolang er een plaatje wordt klaargemaakt of verstuurd, valt er even niets te kiezen
  const kies = d.openen ? button({ label: tk('bezig') }) : gaat || er.length >= MAX_BEELDEN ? ''
    : `<label class="${klas}">${tk(er.length ? 'prijs.nogEen' : 'prijs.kies')}${veld}</label>`;
  const stuur = er.length && !d.openen ? zekerKnop(d, 'zekerStuur', {
    act: 'qbStuurBeelden', label: tk('prijs.stuur', v), zeker: tk('prijs.stuurZeker', v), variant: 'pri', dicht: wachtEven(d, 'zekerStuur'),
    uitleg: metBericht(d, 'zekerStuur', p, tk('prijs.nogNiets'), tk('prijs.stuurUitleg', v))
  }) : '';
  return `<p class="small">${tk(p.stand === 'gestuurd' ? 'prijs.vervangt' : 'prijs.kiesUitleg')}</p>${er.length ? beeldRij(er, !gaat) : ''}
    <div class="acts">${stuur}${foutVan(d, 'zekerStuur')}${kies}</div>${foutVan(d, 'openen')}`;
}
/** Dezelfde knoppen, ingeklapt: als het invulkaartje nog leeg is maar jullie het in het gesprek al eens zijn, of voor andere kaartjes dan die er al waren.
 *  d.andere = de prijs waarvoor je ze openklapte. Zolang ze onderweg zijn blijft het open: daar staat hoe het gaat. */
function stuurOok(d, p) {
  const open = d.andere === p.id, titel = tk(p.stand === 'gestuurd' ? 'prijs.andere' : 'prijs.toch');
  return uitklap('qbAndere', titel, open, d.bezig === 'zekerStuur') + (open ? stuurDeel(d, p) : '');
}

// ---------- het gesprek ----------
/** Een film die de winnaar stuurt, zoals in Chat: misschien wil hij die liever zien. */
function filmBlok(id) {
  const naam = film(id) || tk('laden'), naar = `data-open="${id}" aria-label="${esc(t('chat.naarFilm', { t: naam }))}"`;
  return `<div class="gfilm"><button class="gbeeld" ${naar}>${breedBeeld(id, naam)}</button><div class="gtitel"><b>${esc(naam)}</b></div></div>`;
}
/** Een bericht. Wat jij als Fillem schreef staat rechts, zoals in elk gesprek. */
function bericht(b, i, alle) {
  const dag = x => dagTekst(x.moment, nu()), hoortBij = x => x && x.vanFillem === b.vanFillem && dag(x) === dag(b);
  const nieuweDag = !i || dag(alle[i - 1]) !== dag(b), eind = !hoortBij(alle[i + 1]), tekst = b.vanFillem ? b.tekst : maskeer(b.tekst);
  const klas = ['gb', b.vanFillem ? 'jij' : '', hoortBij(alle[i - 1]) ? '' : 'eerst', eind ? 'eind' : '', b.filmId ? 'breed' : ''].filter(Boolean).join(' ');
  const wat = (b.filmId ? filmBlok(b.filmId) : '') + (tekst ? `<p class="gbub">${esc(tekst)}</p>` : '');
  return `${nieuweDag ? `<li class="gdag">${hoofd(dag(b))}</li>` : ''}
    <li class="${klas}" data-merk="${esc(b.id)}"><div>${wat}${eind ? `<small class="qbklok">${klokTekst(b.moment)}</small>` : ''}</div></li>`;
}
/** Het gesprek met een winnaar: de laatste berichten, en een veld om te antwoorden. */
function gesprekDeel(d, p) {
  const tekst = stand().tekst[p.id] || '', schrijf = tk('prijs.schrijf'), lang = p.berichten.length > LANG && d.helemaal !== p.id;
  (d.gezien ||= {})[p.id] = p.berichten.at(-1)?.id;   // tot hier staat het op je scherm (praten.js)
  const meer = lang ? `<button class="linkbtn qbeerdere" ${attr('qb-helemaal', p.id)}>${tk('prijs.eerdere')}</button>` : '';
  return `<div class="gesprek qbgesprek">${meer}<ol>${(lang ? p.berichten.slice(-LAATSTE) : p.berichten).map(bericht).join('')}</ol></div>
    <div class="ginvoer"><textarea id="qb-antw-${p.id}" ${attr('qb-antwoord', p.id)} data-groei rows="1" maxlength="2000" enterkeyhint="send"
      placeholder="${schrijf}" aria-label="${schrijf}">${esc(tekst)}</textarea>
    <button class="gstuur" ${attr('qb-stuur', p.id)} aria-label="${t('chat.stuur')}" aria-disabled="${!!d.bezig || !tekst.trim()}">${svg('stuur', 2.4)}</button></div>
    ${foutVan(d, 'praat-' + p.id)}`;
}

// ---------- opnieuw invullen en doorgeven ----------
/** Het kaartje weer openzetten: omdat er iets niet kan (de film draait daar niet), of omdat de winnaar te laat was. Dan is er minstens drie dagen de tijd. */
function heropenKnop(d, p) {
  const soort = p.stand === 'voorbij' ? 'meerTijd' : 'heropen', tot = Math.max(p.tot, tijdstip(plusDagen(inNederland(nu()).dag, 3), '23:59'));
  const uitleg = tk(`prijs.${soort}Uitleg`, { naam: hoofd(naamVan(p)), tot: totWanneer(tot, nu()) });
  return zekerKnop(d, 'zekerOpen', {
    act: 'qbHeropen', label: tk('prijs.' + soort), zeker: tk('prijs.heropenZeker'), uitleg, variant: '', dicht: wachtEven(d, 'zekerOpen')
  });
}
function doorDeel(d, heel, eerst = true) {
  const v = volgendeWinnaar(heel), p = huidigePrijs(heel); if (prijsStand(heel.week, nu(), heel) !== 'door') return '';
  if (d.zekerDoor !== stuurVraag(p)) delete d.zekerDoor;   // net als bij het sturen
  const wat = tk('prijs.doorUitleg', { naam: hoofd(naamVan(v)), plek: v.plek }), label = tk('prijs.door', { naam: naamTekst(v) });
  const uitleg = metBericht(d, 'zekerDoor', p, tk('prijs.nogNietDoor'), wat);
  const knop = zekerKnop(d, 'zekerDoor', {
    act: 'qbGeefDoor', label, zeker: tk('prijs.doorZeker'), uitleg, variant: eerst ? 'pri' : '', dicht: wachtEven(d, 'zekerDoor')
  });
  return `<div class="acts">${knop}</div>${foutVan(d, 'zekerDoor')}`;
}
/** Wie de kaartjes eerder had, met zijn gesprek. */
const eerderDeel = d => p => {
  const open = d.eerder === p.id; return uitklap(attr('qb-eerder', p.id), tk('prijs.eerder', { naam: naamVan(p) }), open) + (open ? gesprekDeel(d, p) : '');
};

/**
 * Alles over de kaartjes van deze week. d = het venster quizWeek. Schreef er een winnaar, dan staat dat gesprek direct onder de kop ('Sanne schreef je'), ook
 * als je daarna geantwoord hebt (d.vooraan). Dat kiezen we als het scherm opengaat, of als je bovenaan staat: onder het lezen springt er niets. Zolang er een
 * bericht wacht, vallen de andere knoppen niet op.
 */
export function prijsDeel(d, heel) {
  const [p, ...eerder] = heel.prijzen; if (!p) return doorDeel(d, heel);
  const { stand } = p, mag = magSturen(heel), gekozen = mag && d.andere === p.id && !!d.beelden?.length;
  const wacht = schreef(heel); if (d.vooraan === undefined || (wacht && d.bovenaan)) d.vooraan = wacht?.id || null;
  const boven = heel.prijzen.find(x => x.id === d.vooraan);
  const gesprek = x => {
    // met het nummer van het laatste bericht dat hier staat: kwam er net een bij dat je nog niet zag, dan blijft dat wachten
    const niets = x === wacht ? button({ label: tk('prijs.niets'), variant: 'ghost', attrs: { 'data-qb-niets': openBerichten(x).at(-1).id } }) : '';
    const knoppen = niets + (x === p && mag && (stand === 'ingevuld' || stand === 'voorbij') ? heropenKnop(d, p) : '');
    // bovenaan staat al dat hij schreef, behalve als daar staat hoe het met het versturen gaat
    const naam = naamVan(x), schreefJe = x === wacht && p.zending && tk('doe.antwoorden.kop', { naam: hoofd(naam) });
    const kop = schreefJe || (x === wacht && x === boven ? '' : tk('prijs.gesprek', { naam }));
    return (kop && sectieKop(kop)) + gesprekDeel(d, x)
      + (knoppen && `<div class="acts">${knoppen}</div>${foutVan(d, 'zekerOpen')}`);
  };
  return [
    boven ? gesprek(boven) : '', doorDeel(d, heel, !wacht && !gekozen),   // koos je toch kaartjes, dan valt 'Stuur' op
    p.dag && (stand === 'ingevuld' || stand === 'gestuurd') ? keuzeDeel(p) : '',
    mag && stand === 'ingevuld' ? sectieKop(tk('prijs.kaartjes')) + stuurDeel(d, p, !wacht) : '',
    stand === 'gestuurd' ? stuurOok(d, p) + verstuurdDeel(p) : '',
    p === boven ? '' : gesprek(p),
    mag && (stand === 'invullen' || stand === 'voorbij') ? stuurOok(d, p) : '',
    ...eerder.filter(x => x !== boven).map(eerderDeel(d))
  ].join('');
}
