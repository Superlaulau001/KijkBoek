// De woorden van het beheer van de filmquiz: een taak, een stand, een fout. Alleen tekst; wat er staat is al veilig voor html (esc).
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { VAN_SERVER } from '../../core/gedeeld/quizbeheer.js';
import { VRAGEN, eindVan, faseVan } from '../quiz/klok.js';
import { genreNaam } from '../quiz/genres.js';
import { MIN_FILMS, doorgeven, huidigePrijs, winnaarEruit } from './taken.js';
import { dagTekst, heleMinuut, hoofd, klokTekst, korteDag, tijdstip, totWanneer, wanneer, wekenVer } from './tijd.js';

export const tk = (k, v) => t('quizbeheer.' + k, v);
/** Elke fout die een scherm hier kan krijgen. De rest heet 'anders'. */
export const FOUTEN = [...VAN_SERVER, 'niet-beschikbaar', 'offline', 'server', 'te-groot', 'geen-foto', 'geen-kopie'];
export const foutTekst = f => tk('fout.' + (FOUTEN.includes(f) ? f : 'anders'));

/** Hoe iemand heet, als gewone tekst (voor een knop: button() maakt hem zelf veilig). Wat mensen zelf kiezen gaat langs het woordfilter. */
export const naamTekst = p => maskeer(p?.weergavenaam || (p?.gebruikersnaam ? '@' + p.gebruikersnaam : '')) || tk('iemand');
/** Dezelfde naam, veilig voor html. */
export const naamVan = p => esc(naamTekst(p));
export const genreKop = q => esc(hoofd(genreNaam(q.genre)));
/** 'Deze week', 'Volgende week', of 'Week van 1 februari'. */
export function weekNaam(q, nu) {
  const n = wekenVer(q.maandag, nu); return Math.abs(n) > 1 ? tk('week.van', { dag: korteDag(q.maandag) }) : tk('week.' + (n ? (n > 0 ? 'volgende' : 'vorige') : 'deze'));
}

// ---------- nog te doen ----------
/** Vóór wanneer: 'maandag 12.00' ('gisteren om 12.00' als het te laat is), of bij de kaartjes alleen de dag. */
const tot = (taak, nu) => (taak.dag ? dagTekst(tijdstip(taak.dag, '12:00'), nu) : (taak.laat ? wanneer : totWanneer)(taak.voor, nu));
/** Eén regel, voor in Instellingen: 'Nog te doen: de films kiezen, vóór maandag 12.00'. */
export function taakZin(taak, nu) {
  const wat = tk('taak.' + taak.wat); if (taak.voor === null) return tk('blok.nu', { wat });
  return tk(!taak.laat ? 'blok.voor' : taak.dag ? 'blok.dag' : 'blok.laat', { wat, tot: tot(taak, nu) });
}
/** Een taak bovenaan een scherm: {kop, zin, knop}. d = de hele week, als we die hebben. */
export function taakKop(taak, nu, d = null) {
  const { q, wat } = taak, p = huidigePrijs(d), naam = p ? naamVan(p) : tk('deWinnaar'), v = { naam: hoofd(naam), wie: naam, tot: taak.voor === null ? '' : tot(taak, nu) };
  const nog = wat === 'films' && q.films.length ? MIN_FILMS - q.films.length : wat === 'vragen' && q.vragen ? VRAGEN - q.vragen : 0;
  const waarom = wat === 'doorgeven' ? (d && p && winnaarEruit(d) ? 'eruit' : 'stil') : taak.laat ? 'laat' : 'onder';
  return { kop: nog ? tk(`doe.${wat}.nog`, { n: nog }) : tk(`doe.${wat}.kop`, v), zin: wat === 'antwoorden' ? '' : tk(`doe.${wat}.${waarom}`, v), knop: tk(`doe.${wat}.knop`) };
}

// ---------- hoe staat het ervoor? ----------
export const redenVan = q => tk('reden.' + q.afgezegd);
/** Een week waar niets te doen is: {kop, zin}. */
export function standKop(q, nu, d = null) {
  if (q.afgezegd) return { kop: tk(q.afgezegd === 'overslaan' ? 'stand.overgeslagen' : 'stand.nietDoor'), zin: q.afgezegd === 'overslaan' ? '' : redenVan(q) };
  if (nu < q.startOp) return { kop: tk('stand.klaar'), zin: tk('stand.nakijken', { dag: dagTekst(eindVan(q), nu), klok: klokTekst(heleMinuut(eindVan(q))) }) };
  if (faseVan(q, nu) === 'bezig') return { kop: tk('stand.bezig'), zin: tk('stand.straks', { klok: klokTekst(heleMinuut(eindVan(q))) }) };
  if (!q.uitslag) return { kop: tk('stand.gespeeld'), zin: tk('stand.uitslag', { wanneer: wanneer(q.uitslagOp, nu) }) };
  const p = huidigePrijs(d), naam = p ? naamVan(p) : tk('deWinnaar'), v = { naam: hoofd(naam), wie: naam };
  switch (q.prijs?.stand) {
    case 'invullen': {
      const daarna = p && doorgeven(d) === 'wacht' ? ' ' + tk('stand.daarna') : ''; return { kop: p ? tk('stand.gewonnen', v) : tk('stand.wacht'), zin: p ? tk('stand.tot', { tot: totWanneer(p.tot, nu) }) + daarna : '' };
    }
    case 'ingevuld': return { kop: tk('doe.kopen.kop'), zin: '' };
    case 'gestuurd': return { kop: tk('stand.gestuurd', v), zin: p?.gestuurdOp ? hoofd(wanneer(p.gestuurdOp, nu)) : '' };
    case 'voorbij': return { kop: tk('stand.stil', v), zin: '' };
    default: return { kop: tk('stand.geenWinnaar'), zin: tk('stand.geenPunten') };
  }
}
/** Hetzelfde in een paar woorden, voor een lijst met weken. */
export function kort(q, nu) {
  if (q.afgezegd) return tk(q.afgezegd === 'overslaan' ? 'kort.overgeslagen' : 'kort.afgezegd');
  if (nu < q.startOp) return q.films.length >= MIN_FILMS && q.vragen >= VRAGEN ? tk('kort.klaar') : !q.films.length && !q.vragen ? tk('kort.niets') : tk('kort.deels', { films: tk('kort.films', { n: q.films.length }), vragen: tk('kort.vragen', { n: q.vragen }) });
  if (!q.uitslag) return tk('kort.gespeeld');
  return tk('kort.' + ({ invullen: 'wacht', ingevuld: 'kopen', gestuurd: 'gestuurd', voorbij: 'stil' }[q.prijs?.stand] || 'geenWinnaar'));
}
