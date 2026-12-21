// De tekst van de iOS-statusbalk (tijd, batterij) is donker op de lichte balk bovenaan, en licht zodra daar iets donkers
// staat: het openingsscherm, een open venster, de inlogpoort of snel raten. Alleen in de iOS-app (@capacitor/status-bar).
import { $ } from './dom.js';
import { isNative } from './platform.js';

const LAGEN = ['#intro', '#sheet', '#poort', '#swipe', '#reels'];

/** Staat er nu iets donkers achter de statusbalk? zichtbaar(selector) → bool (los, zodat de test hem kan nadoen). */
export const isDonkerBoven = zichtbaar => LAGEN.some(zichtbaar);

const inBeeld = s => { const e = $(s); return !!e && !e.hidden && !e.classList.contains('weg') && (s !== '#sheet' || e.classList.contains('open')) };

/** Bij de start aanroepen. */
export async function startStatusbalk() {
  if (!isNative()) return;
  const { StatusBar, Style } = await import('@capacitor/status-bar');
  let nu = null;
  const zet = () => { const s = isDonkerBoven(inBeeld) ? Style.Dark : Style.Light; if (s !== nu) { nu = s; StatusBar.setStyle({ style: s }).catch(() => {}) } };   // Style.Dark = lichte tekst
  const kijker = new MutationObserver(zet);
  LAGEN.forEach(s => { const e = $(s); if (e) kijker.observe(e, { attributes: true, attributeFilter: ['hidden', 'class'] }) });
  zet();
}
