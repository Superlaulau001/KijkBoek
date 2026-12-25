// De woorden van het beheer van de filmquiz: een taak, een stand, een fout. Alleen tekst; wat er staat is al veilig voor html (esc).
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { VAN_SERVER } from '../../core/gedeeld/quizbeheer.js';
import { VRAGEN, eindVan, faseVan } from '../quiz/klok.js';
import { genreNaam, genreOver } from '../quiz/genres.js';
import { MIN_FILMS, huidigePrijs, isGewist, prijsStand, schreef, volgendeWinnaar, vragenKlaar, winnaarEruit } from './taken.js';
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

// ---------- nog te doen ----------
/** Vóór wanneer: 'maandag 12.00' ('gisteren om 12.00' als het te laat is), of bij de kaartjes alleen de dag. */
const tot = (taak, nu) => (taak.dag ? dagTekst(tijdstip(taak.dag, '12:00'), nu) : (taak.laat ? wanneer : totWanneer)(taak.voor, nu));
/** Eén regel, voor in Instellingen: 'Nog te doen: de films kiezen, vóór maandag 12.00'. */
export function taakZin(taak, nu) {
  const wat = tk('taak.' + taak.wat); if (taak.voor === null) return tk('blok.nu', { wat });
  return tk(!taak.laat ? 'blok.voor' : taak.dag ? 'blok.dag' : 'blok.laat', { wat, tot: tot(taak, nu) });
}
/** Kaartjes die je net verstuurde (p.zending, zie prijs-actions.js) zijn nog onderweg, of het lukte niet. Dat gaat voor wat er anders staat.
 *  → {kop, zin, kort}, of null als er niets onderweg is. */
function zendKop(d) {
  const van = huidigePrijs(d)?.zending, hoe = van?.bezig === 'zekerStuur' ? 'onderweg' : 'mislukt';
  return van ? { kop: tk('stand.' + hoe), zin: hoe === 'mislukt' ? tk('stand.staanKlaar') : '', kort: tk('kort.' + hoe) } : null;
}
/** Een taak bovenaan een scherm: {kop, zin, knop}. d = de hele week, als we die hebben. */
export function taakKop(taak, nu, d = null) {
  const weg = zendKop(d); if (weg) return { ...weg, knop: tk('alles') };
  const { q, wat } = taak, p = wat === 'antwoorden' ? schreef(d) : huidigePrijs(d), naam = p ? naamVan(p) : tk('deWinnaar');
  const v = { naam: hoofd(naam), wie: naam, tot: taak.voor === null ? '' : tot(taak, nu), n: taak.n };
  const nog = wat === 'films' && q.films.length ? MIN_FILMS - q.films.length : wat === 'vragen' && q.vragen ? VRAGEN - q.vragen : 0;
  const waarom = wat === 'doorgeven' ? (d && p && !winnaarEruit(d) ? 'stil' : 'eruit') : taak.redden ? 'redden' : taak.laat ? 'laat' : taak.alles ? 'alles' : 'onder';
  const zonder = wat === 'antwoorden' || (wat === 'kopen' && !v.tot) || (wat === 'doorgeven' && !d);   // de kop zegt genoeg, of we weten nog niet waarom
  return { kop: nog ? tk(`doe.${wat}.nog`, { n: nog }) : tk(`doe.${wat}.kop`, v), zin: zonder ? '' : tk(`doe.${wat}.${waarom}`, v), knop: tk(`doe.${wat}.knop`) };
}

// ---------- hoe staat het ervoor? ----------
/** Waarom een week niet doorging. Een maand na de quiz weet de server niet meer hoeveel mensen zich aanmeldden. */
export function redenVan(q, nu) {
  if (q.afgezegd !== 'te-weinig' || isGewist(q, nu)) return tk('reden.' + q.afgezegd);
  return q.bezet ? tk('reden.maar', { n: q.bezet }) : tk('reden.geen');
}
/** Na de uitslag: hoe het met de kaartjes staat. */
function prijsKop(q, nu, d) {
  const p = huidigePrijs(d), v = { naam: hoofd(p ? naamVan(p) : tk('deWinnaar')) }, weg = zendKop(d); if (weg) return weg;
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
/** Hetzelfde in een paar woorden, voor een lijst met weken. d = de hele week, als we die hebben. */
export function kort(q, nu, d = null) {
  if (q.afgezegd) return tk('kort.' + (q.afgezegd === 'overslaan' ? 'overgeslagen' : nu < q.startOp ? 'gaatNiet' : 'gingNiet'));
  if (q.uitslag) return zendKop(d)?.kort || tk('kort.' + PRIJS_KORT[prijsStand(q, nu, d)]);
  if (nu >= q.startOp) return tk('kort.gespeeld');
  const vragen = vragenKlaar(q, nu, d); if (q.films.length >= MIN_FILMS && vragen >= VRAGEN) return tk('kort.klaar');
  if (!q.films.length && !vragen) return tk('kort.niets');
  return tk('kort.deels', { films: tk('kort.films', { n: q.films.length }), vragen: tk('kort.vragen', { n: vragen }) });
}
