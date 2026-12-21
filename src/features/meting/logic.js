// Opstartmeting als tekst: om te lezen in de app en te delen (plakken in een gesprek of notitie).
// De namen van de meetpunten ('vooraf profiel', 'tmdb verwerken') zijn code-namen en worden niet vertaald: zo zijn ze
// terug te vinden in de code (core/meting en de plekken die werk()/wacht()/punt()/tel() aanroepen).
import { metingen, MEET } from '../../core/meting/index.js';
import { shareText } from '../../core/share.js';
import { t } from '../../core/i18n/index.js';
import { fmtShort, iso, pad } from '../../core/format.js';
import { APP_NAME } from '../../app.config.js';

/** Alle bewaarde metingen, nieuwste eerst (de lopende bovenaan). */
export const alleMetingen = () => metingen();
/** Hoeveel seconden er na het openen gemeten wordt. */
export const meetSeconden = () => MEET.duur / 1000;

const blok = (kop, regels) => (regels.length ? [kop + ':', ...regels.map(r => '  ' + r)] : [kop + ': ' + t('meting.geen')]);
const paren = o => Object.entries(o || {}).map(([k, v]) => `${k} ${v}`).join(' · ');

/** Eén meting als tekst (regels gescheiden door \n). */
export function metingTekst(m) {
  const d = new Date(m.at || 0), h = m.haper || {};
  const kop = [`${APP_NAME} ${m.versie}`, `${fmtShort(iso(d))} ${pad(d.getHours())}:${pad(d.getMinutes())}`, `${((m.duur || 0) / 1000).toFixed(1)} s`];
  if (m.loopt) kop.push(t('meting.loopt'));
  if (m.achtergrond) kop.push(t('meting.achtergrond'));
  return [
    kop.join(' · '),
    `${t('meting.stand')}: ${paren(m.stand) || t('meting.geen')}`,
    ...blok(t('meting.momenten'), (m.punten || []).map(([n, ms, k]) => `${ms} ${n}${k > 1 ? ` (${k}×)` : ''}`)),
    `${t('meting.haperOpening')}: ${t('meting.haperRegel', h.opening || {})}`,
    `${t('meting.haperNa')}: ${t('meting.haperRegel', h.daarna || {})}`,
    ...(m.bezet ? [`${t('meting.bezetOpening')}: ${t('meting.haperRegel', m.bezet.opening)}`, `${t('meting.bezetNa')}: ${t('meting.haperRegel', m.bezet.daarna)}`] : []),
    ...blok(t('meting.ergste'), (h.ergste || []).map(([b, duur, gemeten, namen, bezet]) =>
      `${b}: ${duur} ms, ${t('meting.bezet', { ms: bezet ?? '?' })}, ${t('meting.gemeten', { ms: gemeten })}${namen.length ? ': ' + namen.map(([n, x]) => `${n} ${x}`).join(', ') : ''}`)),
    ...blok(t('meting.werk'), (m.werk || []).map(([n, tot, k, max]) => `${n}: ${tot} · ${k}× · max ${max}`)),
    ...blok(t('meting.wacht'), (m.wacht || []).map(([n, b, eerste, k, max]) => `${n}: @${b} · ${eerste} · ${k}× · max ${max}`)),
    ...blok(t('meting.acties'), (m.acties || []).map(([b, soort, doel, w, werk, beeld]) =>
      `${b} ${t(soort === 'tik' ? 'meting.tik' : 'meting.toets')} ${doel}: ${w} / ${werk} / ${beeld}`)),
    `${t('meting.tellers')}: ${paren(m.tel) || t('meting.geen')}`
  ].join('\n');
}

/** Alle metingen delen (deelmenu, anders het klembord). → 'gedeeld' | 'gekopieerd' | 'gestopt' | 'mislukt' */
export const deelMetingen = () => shareText(alleMetingen().map(metingTekst).join('\n\n'), t('meting.titel'));
