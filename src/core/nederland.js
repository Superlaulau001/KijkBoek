// Rekenen in Nederlandse tijd. De filmquiz begint op een dag en een tijd in Nederland, ook als je toestel ergens anders staat. Rekenwerk, zonder teksten: hoe
// je een moment opschrijft, staat in core/tijd.js en core/i18n.
export const TZ = 'Europe/Amsterdam';
const MINUUT = 60_000, UUR = 60 * MINUUT, DAG = 24 * UUR;
const KLOK = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

/** Tijdstip (ms) → {dag: '2027-01-20', tijd: '20:00'} in Nederland. */
export function inNederland(ms) {
  const p = {}; for (const x of KLOK.formatToParts(ms)) p[x.type] = x.value;
  return { dag: `${p.year}-${p.month}-${p.day}`, tijd: `${p.hour}:${p.minute}` };
}
/** Middernacht van een dag, alsof hij in Londen in de winter ligt: alleen om mee te rekenen. NaN als de dag niet bestaat (31 februari). */
export function dagMs(dag) {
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
