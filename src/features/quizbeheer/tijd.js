// Nederlandse tijd voor het beheer van de filmquiz. De quiz begint op een dag en een tijd in Nederland, ook als Laurens zelf op reis is; daarom rekent en
// schrijft dit scherm alles in die tijd, en niet in die van het toestel. Rekenwerk en teksten, zonder scherm.
import { fmtDatum, locale, t } from '../../core/i18n/index.js';

const TZ = 'Europe/Amsterdam', MINUUT = 60_000, UUR = 60 * MINUUT, DAG = 24 * UUR;
const KLOK = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

/** Tijdstip (ms) → {dag: '2027-01-20', tijd: '20:00'} in Nederland. */
export function inNederland(ms) {
  const p = {}; for (const x of KLOK.formatToParts(ms)) p[x.type] = x.value;
  return { dag: `${p.year}-${p.month}-${p.day}`, tijd: `${p.hour}:${p.minute}` };
}
/** Middernacht van een dag, alsof hij in Londen in de winter ligt: alleen om mee te rekenen. NaN als de dag niet bestaat (31 februari). */
function dagMs(dag) {
  const [, j, m, d] = /^(\d{4})-(\d\d)-(\d\d)$/.exec(dag || '') || [], ms = Date.UTC(+j, m - 1, +d);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === dag ? ms : NaN;
}
/**
 * Een dag en een tijd in Nederland ('2027-01-20', '20:00') → tijdstip (ms), of NaN als het er geen is.
 * De nacht dat de klok vooruitgaat bestaat 02.30 niet: dan 03.30. De nacht dat hij teruggaat is er twee keer een 02.30: dan de tweede. Zo doet de
 * database het ook (at time zone).
 */
export function tijdstip(dag, tijd) {
  const [, u, m] = /^([01]\d|2[0-3]):([0-5]\d)(?::\d\d)?$/.exec(tijd || '') || [], alsUtc = dagMs(dag) + u * UUR + m * MINUUT;
  if (!Number.isFinite(alsUtc)) return NaN;
  const winter = alsUtc - UUR, zomer = alsUtc - 2 * UUR, klopt = ms => { const w = inNederland(ms); return w.dag === dag && w.tijd === `${u}:${m}` };
  return !klopt(winter) && klopt(zomer) ? zomer : winter;
}
/** n dagen erna (of ervoor): '2027-01-20', 1 → '2027-01-21'. */
export const plusDagen = (dag, n) => new Date(dagMs(dag) + n * DAG).toISOString().slice(0, 10);
/** Hoeveel weken een maandag van deze week af ligt: 0 = deze week, 1 = volgende week. */
export function wekenVer(maandag, nu) {
  const vandaag = inNederland(nu).dag, naMaandag = (new Date(dagMs(vandaag)).getUTCDay() + 6) % 7;
  return Math.round((dagMs(maandag) - dagMs(plusDagen(vandaag, -naMaandag))) / (7 * DAG));
}
/** Hoeveel dagen het nog is, op de kalender in Nederland: 0 = vandaag, 1 = morgen, -1 = gisteren. */
const overDagen = (ms, nu) => Math.round((dagMs(inNederland(ms).dag) - dagMs(inNederland(nu).dag)) / DAG);
/** Loopt het toestel gelijk met Nederland? Zo niet, dan zegt het scherm erbij dat het om Nederlandse tijd gaat. */
export const zelfdeTijd = ms => { const d = new Date(ms), w = inNederland(ms).tijd.split(':'); return d.getHours() === +w[0] && d.getMinutes() === +w[1] };

// ---------- in woorden ----------
/** De dag, midden in een zin: 'gisteren', 'vandaag', 'morgen', 'woensdag', en verder weg 'woensdag 20 januari'. */
export function dagTekst(ms, nu) {
  const n = overDagen(ms, nu);
  if (Math.abs(n) <= 1) return t('quizbeheer.dag.' + (n ? (n > 0 ? 'morgen' : 'gisteren') : 'vandaag'));
  return n > 1 && n < 7 ? fmtDatum(ms, { weekday: 'long', timeZone: TZ }) : datumTekst(ms);
}
/** Een datum breekt aan het eind van een regel niet tussen de dag en de maand ('20 januari', 'January 20'). */
const heel = s => s.replace(/ (?=\S+$)/, '\u00a0');
/** 'woensdag 20 januari' (Wednesday, January 20). */
export const datumTekst = ms => heel(fmtDatum(ms, { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ }));
/** '20.00' (8:00 PM). */
export const klokTekst = ms => fmtDatum(ms, { hour: 'numeric', minute: '2-digit', timeZone: TZ })
  .replace(/^(\d+):(\d+)$/, '$1.$2').replace(/\s(?=[AP]M$)/, '\u00a0');
/** De eerstvolgende hele minuut: de quiz is om 20.03 en 45 seconden klaar, dus nakijken kan vanaf 20.04. */
export const heleMinuut = ms => Math.ceil(ms / MINUUT) * MINUUT;
/** 'woensdag om 20.00' */
export const wanneer = (ms, nu) => t('quizbeheer.dag.om', { d: dagTekst(ms, nu), k: klokTekst(ms) });
/** 'maandag 12.00', na 'vóór' of 'tot'. */
export const totWanneer = (ms, nu) => t('quizbeheer.dag.tot', { d: dagTekst(ms, nu), k: klokTekst(ms) });
/** Een dag zonder tijd ('2027-02-05'): 'vrijdag 5 februari'. */
export const losseDag = dag => datumTekst(tijdstip(dag, '12:00'));
/** Dezelfde dag, kort: '5 februari'. */
export const korteDag = dag => heel(fmtDatum(tijdstip(dag, '12:00'), { day: 'numeric', month: 'long', timeZone: TZ }));
export const hoofd = s => s.charAt(0).toLocaleUpperCase(locale()) + s.slice(1);

// ---------- verzetten ----------
/**
 * Alle tijden die meeschuiven als de quiz op een ander moment begint: de uitslag de dag erna om 12.00, en de groep dicht de dag erna om 23.59. Gaat de
 * volgende week dan al open (volgendeOpen), dan gaat de groep op dat moment dicht: er kan er maar één tegelijk zijn.
 */
export function nieuweTijden(startOp, volgendeOpen = Infinity) {
  const erna = plusDagen(inNederland(startOp).dag, 1), uitslagOp = tijdstip(erna, '12:00'), dicht = tijdstip(erna, '23:59');
  return { startOp, uitslagOp, sluitOp: volgendeOpen > uitslagOp ? Math.min(dicht, volgendeOpen) : dicht };
}
