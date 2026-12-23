// De speler: speelt één film (een HLS-adres) af in een <video>. Hij weet niets van knoppen en teksten: hoe het met de film staat, lees je van de <video>.
// Safari kan HLS zelf. Andere browsers krijgen hls.js, en dat halen we alleen dan op (docs/plan-bioscoopavond.md, 'De speler').
import { kiesManier } from './logic.js';

const HLS = 'application/vnd.apple.mpegurl', MP4 = 'video/mp4; codecs="avc1.42E01E,mp4a.40.2"';
const OPTIES = {
  abrEwmaDefaultEstimate: 5e6,       // begin meteen in goede kwaliteit (5 megabit per seconde). Is je internet trager, dan zakt hij vanzelf
  backBufferLength: 30,              // terugspoelen kan niet, dus wat je al zag mag na een halve minuut uit het geheugen
  subtitlePreference: { name: '' }   // geen ondertitels tot je ze kiest. Zonder deze regel zet hls.js de ondertitel aan die de film als standaard noemt
};

/** bijFout() = de film kan niet verder; daarna kan opnieuw(). manier = null: deze browser kan het niet. */
export function maakSpeler(video, src, bijFout) {
  const manier = kiesManier({
    kanZelf: !!video.canPlayType(HLS), managed: 'ManagedMediaSource' in globalThis, kanMse: !!globalThis.MediaSource?.isTypeSupported?.(MP4)
  });
  const haalHls = () => import('hls.js').then(m => m.default);
  if (manier === 'hls') haalHls().catch(() => {});   // alvast ophalen: dan begint de film snel na je klik. Mislukt het, dan merkt laad() dat
  let hls = null, beurt = 0, plek = 0, hersteld = -Infinity;

  // Wat er echt misgaat, komt binnen als 'error'. Wil de browser eerst nog een klik voor het geluid, dan staat de film gewoon op pauze.
  const speel = () => { video.play().catch(() => {}) };

  // De browser kan een stukje film niet lezen. Met hls.js: één keer zelf herstellen. Gaat het binnen 5 seconden weer mis, dan is het echt stuk.
  function stuk() {
    if (!hls || performance.now() - hersteld < 5000) return bijFout();
    hersteld = performance.now(); hls.recoverMediaError(); speel();
  }

  async function laad(vanaf = 0) {
    const ik = ++beurt;
    hls?.destroy(); hls = null;
    if (manier === 'zelf') {
      video.src = src;
      if (vanaf) video.addEventListener('loadedmetadata', () => { video.currentTime = vanaf }, { once: true });
      return speel();
    }
    let Hls;
    try { Hls = await haalHls() } catch (e) { if (ik === beurt) bijFout(); return }
    if (ik !== beurt) return;   // er is intussen opnieuw geladen
    hls = new Hls({ ...OPTIES, startPosition: vanaf || -1 });
    hls.on(Hls.Events.ERROR, (_, f) => { if (f.fatal) f.type === Hls.ErrorTypes.MEDIA_ERROR ? stuk() : bijFout() });
    hls.loadSource(src); hls.attachMedia(video);
    speel();
  }

  video.addEventListener('error', stuk);
  for (const naam of ['timeupdate', 'seeking']) video.addEventListener(naam, () => { if (video.currentTime) plek = video.currentTime });   // onthouden: na een fout staat de <video> soms weer op 0

  video.addEventListener('ended', () => { if (video.webkitDisplayingFullscreen) video.webkitExitFullscreen() });   // de speler van Apple blijft anders op het laatste beeld staan

  return {
    manier,
    start: () => laad(),
    /** Verder waar je was, met alles opnieuw geladen. */
    opnieuw: () => laad(plek),
    /** Pauze of verder. Is de film afgelopen, dan begint hij opnieuw. */
    pauze: () => (video.paused ? speel() : video.pause()),
    geluid: () => { video.muted = !video.muted }
  };
}

/** Volledig scherm aan of uit. Kan dat alleen met de film zelf (iPhone), dan neemt de speler van Apple het over. */
export function volScherm(vak, video) {
  if (document.fullscreenElement) return document.exitFullscreen();
  if (vak.requestFullscreen) return vak.requestFullscreen().catch(() => {});
  try { video.webkitEnterFullscreen?.() } catch (e) {}   // kan pas als de film er is
}
