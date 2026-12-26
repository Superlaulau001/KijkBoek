// De woorden van het beheer van de filmquiz: een taak, een stand, een fout. Alleen tekst; wat er staat is al veilig voor html (esc).
import { esc } from '../../core/format.js';
import { lijstTekst, t } from '../../core/i18n/index.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { VAN_SERVER } from '../../core/gedeeld/quizbeheer.js';
import { VRAGEN, eindVan, faseVan } from '../quiz/klok.js';
import { genreNaam, genreOver } from '../quiz/genres.js';
import { MIN_FILMS, huidigePrijs, isGewist, prijsStand, schreef, volgendeWinnaar, vragenKlaar, winnaarEruit, zendStand } from './taken.js';
import { dagTekst, heleMinuut, hoofd, inNederland, klokTekst, korteDag, tijdstip, totWanneer, wanneer, wekenVer } from './tijd.js';

export const tk = (k, v) => t('quizbeheer.' + k, v);
/** Elke fout die een scherm hier kan krijgen. De rest heet 'anders'. */
export const FOUTEN = [...VAN_SERVER, 'niet-beschikbaar', 'offline', 'server', 'te-groot', 'geen-foto', 'geen-kopie'];
export const foutTekst = f => tk('fout.' + (FOUTEN.includes(f) ? f : 'anders'));

/** Hoe iemand heet, als gewone tekst (voor een knop: button() maakt hem zelf veilig). Wat mensen zelf kiezen gaat langs het woordfilter. */
export const naamTekst = p => maskeer(p?.weergavenaam || (p?.gebruikersnaam ? '@' + p.gebruikersnaam : '')) || tk('iemand');
/** Dezelfde naam, veilig voor html. */
export const naamVan = p => esc(naamTekst(p));
export const genreKop = q => esc(hoofd(genreNaam(q.genre)));
/** Een andere week in een zin, zoals je hem in de lijst terugvindt: 'de quiz over komedies van 27 januari'. */
export const quizVan = q => tk('quizVan', { genre: esc(genreOver(q.genre)), dag: korteDag(inNederland(q.startOp).dag) });
/** 'Deze week', 'Volgende week', of 'Week van 1 februari'. */
export function weekNaam(q, nu) {
  const n = wekenVer(q.maandag, nu); if (Math.abs(n) > 1) return tk('week.van', { dag: korteDag(q.maandag) });
  return tk('week.' + ['vorige', 'deze', 'volgende'][n + 1]);
}

// ---------- wat alleen op dit toestel staat ----------
/** De vragen. hier = {wat, los, mis, mist}, uit alleenHier in vragen.js. */
function hierKop({ wat, los, mis = [], mist }) {
  const klopt = mis.length ? tk('vragen.kloptNiet', { n: mis.length, nrs: lijstTekst(mis.map(String)) }) : '';
  switch (wat) {
    case 'bezig': return { kop: tk('bewaren'), zin: '' };
    case 'anders': return { kop: tk('vragen.anders', { n: 2 }), zin: tk('vragen.fout.anders') };
    case 'weinig': return { kop: tk('doe.vragen.nog', { n: mist }), zin: (klopt && klopt + '. ') + tk('vragen.fout.te-weinig') };
    case 'mis': return { kop: klopt, zin: '' };
    default: return { kop: los ? tk('vragen.los', { n: los }) : tk('vragen.losNiet'), zin: tk('vragen.alleenHier', { n: los || 1 }) };
  }
}
/** In één stuk tekst, voor waar al een andere kop staat. Is het nog aan het bewaren, dan niets. */
export function hierTekst(hier) {
  if (!hier || hier.wat === 'bezig') return ''; const { kop, zin } = hierKop(hier);
  return ['weinig', 'anders'].includes(hier.wat) ? zin : [kop + '.', zin].filter(Boolean).join(' ');
}
/** Alleen 'Vraag 10 klopt nog niet.', of niets als ze allemaal kloppen. */
export const misTekst = hier => (hier?.mis?.length ? hierTekst({ ...hier, wat: 'mis' }) : '');
/** Hetzelfde als hierTekst, waar de vijftien van de server genoeg zijn om door te gaan: dan krijgen de spelers die. */
export function hierOud(hier) {
  if (!hier || ['bezig', 'anders'].includes(hier.wat)) return hierTekst(hier);
  return `${hier.wat === 'weinig' ? misTekst(hier) || tk('vragen.losNiet') + '.' : hierTekst(hier)} ${tk('doe.hier.onder')}`;
}
/** Klein, bij de regel 'Vragen': '15 alleen op dit toestel', of 'vraag 7 klopt nog niet'. */
export function hierBij(hier) {
  if (!hier || hier.wat === 'bezig') return ''; const n = hier.los + hier.mis.length; if (hier.wat !== 'mis' && n) return tk('rij.hier', { n });
  const tekst = hier.wat === 'mis' ? hierKop(hier).kop : tk('kort.hier'); return tekst.charAt(0).toLowerCase() + tekst.slice(1);
}
/** De films. hier = {wat, nog, over, …}, uit filmsHier in films.js. */
function filmsKop({ wat, nog, over }) {
  const nietBij = over.length ? ' ' + tk('films.nietBij', { n: over.length, films: esc(lijstTekst(over)) }) : '';
  switch (wat) {
    case 'bezig': return { kop: tk('bewaren'), zin: '' };
    case 'veel': return { kop: tk('films.haalWeg', { n: nog }), zin: tk('films.teVeel') + nietBij };
    case 'weinig': return { kop: tk('doe.films.nog', { n: nog }), zin: tk('films.pas') };
    default: return { kop: tk('films.los'), zin: tk('films.alleenHier') };
  }
}
/** Samen te veel films, of te weinig om te bewaren: wat je daaraan doet, in één stuk tekst. Anders niets. */
export function filmsTekst(hier) { if (!['veel', 'weinig'].includes(hier?.wat)) return ''; const { kop, zin } = filmsKop(hier); return `${kop}. ${zin}` }
/** Klein, bij de regel 'Films': '3 alleen op dit toestel', of '1 wijziging alleen op dit toestel' als er ook een film af moet. */
export const filmsBij = hier => (!hier || hier.wat === 'bezig' ? '' : tk(hier.eraf ? 'rij.hierAnders' : 'rij.hier', { n: hier.n }));
/** Waarom er bij het uitloggen nog iets alleen hier staat, als Laurens er eerst zelf iets aan moet doen. alle = alleenHier en filmsHier van elke week. Moet er
 *  ook iets gewoon nog heen, dan niets: dat ligt aan het internet. */
export function uitTekst(alle) {
  if (!alle.length || alle.some(h => ['los', 'bezig'].includes(h.wat))) return ''; const mis = alle.length === 1 && alle[0].mis;
  return mis?.length ? tk('uit.kloptNiet', { n: mis.length, nrs: lijstTekst(mis.map(String)) }) : tk('uit.nietAf');
}
/** Gaat een taak over de films? Dan gaat wat er alleen hier staat dat ook. */
const overHier = ({ wat, hier }) => (['films', 'keuze'].includes(wat) ? filmsKop : hierKop)(hier);
/** Zegt een taak zelf al wat er moet ('Nog 3 vragen')? Anders gaat de kop over wat er alleen hier staat. */
const zegtZelf = ({ wat, hier }) => !hier || wat === 'door' || (['vragen', 'nieuw'].includes(wat) && ['mis', 'weinig'].includes(hier.wat));

// ---------- nog te doen ----------
/** Vóór wanneer: 'maandag 12.00' ('gisteren om 12.00' als het te laat is), of bij de kaartjes alleen de dag. */
const nogVandaag = (taak, nu) => !!taak.dag && taak.dag === inNederland(nu).dag;   // de dag waarop de winnaar wil gaan: dan kan het vaak nog net
const tot = (taak, nu) => (taak.dag ? dagTekst(tijdstip(taak.dag, '12:00'), nu) : (taak.laat ? wanneer : totWanneer)(taak.voor, nu));
/** Eén regel, voor in Instellingen: 'Nog te doen: de films kiezen, vóór maandag 12.00'. */
export function taakZin(taak, nu) {
  if (taak.wat === 'sturen') return tk('stand.' + taak.hoe) + '.';   // 'De kaartjes worden verstuurd.'
  if (!zegtZelf(taak)) { const { kop } = overHier(taak); return /[?…]$/.test(kop) ? kop : kop + '.' }
  const wat = tk('taak.' + taak.wat); if (taak.voor === null) return tk('blok.nu', { wat });
  return tk(!taak.laat ? 'blok.voor' : nogVandaag(taak, nu) ? 'blok.vandaag' : taak.dag ? 'blok.dag' : 'blok.laat', { wat, tot: tot(taak, nu) });
}
/** Een taak bovenaan een scherm: {kop, zin, knop}. d = de hele week, als we die hebben. */
export function taakKop(taak, nu, d = null) {
  const { q, wat, hoe, hier } = taak; if (wat === 'sturen') return { kop: tk('stand.' + hoe), zin: hoe === 'mislukt' ? tk('stand.staanKlaar') : '', knop: tk('alles') };
  const p = wat === 'antwoorden' ? schreef(d) : huidigePrijs(d), naam = p ? naamVan(p) : tk('deWinnaar');
  const v = { naam: hoofd(naam), wie: naam, tot: taak.voor === null ? '' : tot(taak, nu), n: hier?.mist || taak.n };
  const er = hier ? VRAGEN - hier.mist : q.vragen;
  const nog = wat === 'films' && q.films.length ? MIN_FILMS - q.films.length : wat === 'vragen' && er ? VRAGEN - er : 0;
  const waarom = wat === 'doorgeven' ? (d && p && !winnaarEruit(d) ? 'stil' : 'eruit') : taak.redden ? 'redden' : nogVandaag(taak, nu) ? 'vandaag'
    : taak.laat ? 'laat' : taak.alles ? 'alles' : 'onder';
  const zonder = wat === 'antwoorden' || (wat === 'kopen' && !v.tot) || (wat === 'doorgeven' && !d);   // de kop zegt genoeg, of we weten nog niet waarom
  const zin = zonder ? '' : tk(`doe.${wat}.${waarom}`, v), knop = tk(`doe.${wat}.knop`);
  if (!zegtZelf(taak)) {
    const h = overHier(taak); return { ...h, zin: ['bezig', 'anders', 'veel'].includes(hier.wat) ? h.zin : `${h.zin} ${zin}`.trim(), knop };
  }
  const alles = (wat === 'door' ? [zin, hierOud(hier)] : [misTekst(hier), zin]).filter(Boolean).join(' ');
  return { kop: nog ? tk(`doe.${wat}.nog`, { n: nog }) : tk(`doe.${wat}.kop`, v), zin: alles, knop };
}

// ---------- hoe staat het ervoor? ----------
/** Waarom een week niet doorging. Een maand na de quiz weet de server niet meer hoeveel mensen zich aanmeldden. */
export function redenVan(q, nu) {
  if (q.afgezegd !== 'te-weinig' || isGewist(q, nu)) return tk('reden.' + q.afgezegd);
  return q.bezet ? tk('reden.maar', { n: q.bezet }) : tk('reden.geen');
}
/** Na de uitslag: hoe het met de kaartjes staat. */
function prijsKop(q, nu, d) {
  const p = huidigePrijs(d), v = { naam: hoofd(p ? naamVan(p) : tk('deWinnaar')) };
  switch (prijsStand(q, nu, d)) {
    case 'zonder': return { kop: tk('stand.gespeeld'), zin: tk('stand.zonder') };
    case 'gewist': return { kop: tk('stand.gespeeld'), zin: '' };
    case 'invullen':
      if (!p) return { kop: tk('stand.wacht'), zin: '' };
      return {
        kop: tk(p.plek > 1 ? 'stand.krijgt' : 'stand.gewonnen', v),
        zin: tk('stand.tot', { tot: totWanneer(p.tot, nu) }) + (volgendeWinnaar(d) ? ' ' + tk('stand.daarna') : '')
      };
    case 'ingevuld': return { kop: tk('doe.kopen.kop'), zin: '' };
    case 'gestuurd': return { kop: tk('stand.gestuurd', v), zin: p?.gestuurdOp ? tk('stand.gestuurdOp', { wanneer: wanneer(p.gestuurdOp, nu) }) : '' };
    case 'weg': return { kop: tk('stand.verstuurd'), zin: tk('stand.accountWeg') };
    case 'door': return { kop: tk('stand.stil', v), zin: '' };
    case 'stil': return { kop: tk('stand.stil', v), zin: tk('prijs.niemand') };
    case 'eruit': return { kop: tk('stand.geenWinnaar'), zin: tk('prijs.niemand') };
    default: return { kop: tk('stand.geenWinnaar'), zin: d && !d.spelers.some(s => s.punten > 0) ? tk('stand.geenPunten') : '' };
  }
}
/** Een week waar niets te doen is: {kop, zin}. d = de hele week, als we die hebben. */
export function standKop(q, nu, d = null) {
  if (q.afgezegd === 'overslaan') return { kop: tk('stand.overgeslagen'), zin: '' };
  if (q.afgezegd) return { kop: tk('stand.nietDoor'), zin: redenVan(q, nu) };
  if (q.uitslag) return prijsKop(q, nu, d);
  const klaar = eindVan(q), klok = klokTekst(heleMinuut(klaar));
  if (nu < q.startOp) return { kop: tk('stand.klaar'), zin: tk('stand.nakijken', { dag: dagTekst(klaar, nu), klok }) };
  if (faseVan(q, nu) === 'bezig') return { kop: tk('stand.bezig'), zin: tk('stand.straks', { klok }) };
  return { kop: tk('stand.gespeeld'), zin: tk('stand.uitslag', { wanneer: wanneer(q.uitslagOp, nu) }) };
}
const PRIJS_KORT = {
  zonder: 'gespeeld', gewist: 'gespeeld', invullen: 'wacht', ingevuld: 'kopen', gestuurd: 'gestuurd', weg: 'gestuurd', door: 'door', stil: 'stil',
  eruit: 'geenWinnaar', geen: 'geenWinnaar'
};
/** Hetzelfde in een paar woorden, voor een lijst met weken. d = de hele week, als we die hebben. hier = wat er alleen op dit toestel staat. */
export function kort(q, nu, d = null, hier = null) {
  if (q.afgezegd) return tk('kort.' + (q.afgezegd === 'overslaan' ? 'overgeslagen' : nu < q.startOp ? 'gaatNiet' : 'gingNiet'));
  if (q.uitslag) return tk('kort.' + (zendStand(d) || PRIJS_KORT[prijsStand(q, nu, d)]));
  if (nu >= q.startOp) return tk('kort.gespeeld');
  if (['los', 'weinig', 'anders', 'veel'].includes(hier?.wat)) return tk('kort.hier');
  const vragen = vragenKlaar(q, nu, d); if (q.films.length >= MIN_FILMS && vragen >= VRAGEN) return hier ? hierKop(hier).kop : tk('kort.klaar');
  if (!q.films.length && !vragen) return tk('kort.niets');
  return tk('kort.deels', { films: tk('kort.films', { n: q.films.length }), vragen: tk('kort.vragen', { n: vragen }) });
}
