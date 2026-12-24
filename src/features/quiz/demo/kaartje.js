// Een plaatje van een kaartje voor de voorbeeldquiz, op het toestel zelf getekend. In het echt is dit een schermafbeelding van de echte kaartjes.
import { t } from '../../../core/i18n/index.js';

const kleur = naam => getComputedStyle(document.documentElement).getPropertyValue(naam).trim();

/** → een png, of null als tekenen hier niet kan. */
export async function tekenKaartje({ bioscoop, wanneer }) {
  const c = document.createElement('canvas'), x = c.getContext?.('2d'); if (!x) return null;
  c.width = 900; c.height = 480;
  x.fillStyle = kleur('--kleur-tekst'); x.fillRect(0, 0, 900, 480);
  x.fillStyle = kleur('--kleur-bg'); x.textBaseline = 'top';
  const regel = (tekst, y, maat, dik = 400) => { x.font = `${dik} ${maat}px Jost, sans-serif`; x.fillText(tekst, 56, y, 788) };
  regel(t('quiz.demo.kaartje'), 56, 34); regel(t('quiz.demo.tweePersonen'), 112, 68, 600); regel(bioscoop, 236, 44, 500); regel(wanneer, 300, 44); regel(t('quiz.demo.nietGeldig'), 392, 30);
  return new Promise(r => c.toBlob(r, 'image/png'));
}
