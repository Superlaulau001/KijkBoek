// Een avond in de bioscoopzaal: bij de deur staan, gaan zitten, de film, en weer opstaan. Alles volgt uit de klok (klok.js); hier staat wat er op welk
// moment gebeurt. Wat je dan ziet, tekent zaal.js. De knoppen van de film zelf zitten in ../actions.js.
import './style.css';
import { eenKeer, registerActions } from '../../../core/actions.js';
import { opVoorgrond } from '../../../core/levensloop.js';
import { bedien } from '../actions.js';
import { avond, FILM, minuten, volgendBegin } from '../klok.js';
import { hoeSpelen } from '../speler.js';
import { gordijnTekst, lees, toonLader, toonZaal, zaalHtml } from './screen.js';
import { maakZaal } from './zaal.js';

const KLAARZETTEN = 60;   // zoveel seconden voor het begin halen we het eerste stuk film alvast op
const GEMIST = 3;         // is de film nog maar zoveel seconden bezig, dan begin je toch bij het begin
const NIEUW = { zit: false, klaargezet: false, begonnen: false, einde: null };   // einde = wanneer jouw film klaar was

/** Zet de zaal op de pagina. Gooit een fout als deze browser de zaal niet kan tekenen of de film niet kan spelen: dan komt de gewone speler (pagina.js). */
export function openZaal(film) {
  if (!hoeSpelen()) throw new Error('deze browser kan de film niet spelen');
  document.body.innerHTML = zaalHtml(film);
  const el = id => document.getElementById(id), vak = el('b-speler'), s = { ...NIEUW, begin: volgendBegin(Date.now(), film.duur) };
  const nu = () => avond({ nu: Date.now(), begin: s.begin, duur: film.duur });
  let wacht = null, mislukt = null, wekker = 0, slot = null, verteld = '';   // wacht = op de plaatjes van deze plek wacht je; mislukt = die van deze plek kwamen niet

  const zaal = maakZaal({
    vak, canvas: el('b-beeld'), video: el('b-film'), sluier: el('b-sluier'), namen: el('b-namen'), menu: el('b-menu'),
    // speelt de film, dan blijft het donker tot hij klaar is, ook als je pauzeerde en het op de klok al later is
    hoe: () => { const a = nu(); return { fase: s.begonnen ? 'film' : a.fase, sinds: a.sinds, zit: s.zit, na: s.einde === null ? null : (Date.now() - s.einde) / 1000 } },
    bijLaden: (plek, deel) => { if (plek === wacht) toonLader(deel, plek) }
  });
  const bediening = bedien(film, { film: () => Math.max(0, nu().film), bijEinde });

  /* ---------- wat er op dit moment moet gebeuren ---------- */
  function tik() {
    const a = nu(), klaar = s.einde !== null;
    if (!s.zit) { if (a.fase === 'na') s.begin = volgendBegin(Date.now(), film.duur) }
    else if (!klaar && !s.begonnen) {
      if (a.fase === 'dicht' || a.fase === 'na') return staOp();   // je laptop sliep de hele film lang (of je koos in de proefbalk een ander moment)
      if (a.film >= 0) { s.begonnen = true; bediening.begin(a.film < GEMIST ? 0 : a.film) }
      else if (a.tot < KLAARZETTEN && !s.klaargezet) { s.klaargezet = true; bediening.klaarzetten(0) }
    }
    toonZaal({ a: nu(), begin: s.begin, zit: s.zit, speelt: s.begonnen && !klaar, klaar });
    if (s.zit && (klaar || a.fase === 'open')) zaal.zetTekst(...gordijnTekst(film, klaar ? null : a.tot));
    bediening.opening(s.zit && a.fase === 'film' && !s.begonnen); vertel(a, klaar);
  }
  /** Voor VoiceOver: alleen als er iets nieuws gebeurt. */
  function vertel(a, klaar) {
    const wat = !s.zit ? '' : klaar ? 'Einde' : a.fase === 'open' ? 'Zit' : verteld === 'Zit' ? 'Begin' : verteld || 'Bezig';
    if (wat !== verteld) lees(verteld = wat, { n: minuten(a.tot), titel: film.titel, maker: film.maker });
  }
  /** Zit je in een ander tabblad te wachten, dan geeft de browser soms nog maar één tik per minuut. Daarom is er voor de film zelf ook een wekker. */
  function zetWekker() { clearTimeout(wekker); wekker = setTimeout(tik, Math.max(0, s.begin + FILM * 1000 - Date.now())) }
  function bijEinde() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});   // dan zie je het gordijn dichtgaan
    s.einde = Date.now(); tik();
  }

  /* ---------- gaan zitten en opstaan ---------- */
  async function wachtOp(plek, werk) {
    wacht = plek; toonLader(0, plek);
    try { await werk(); toonLader(null, plek); return true } catch (e) { console.warn('De zaal laadt niet:', e); toonLader('fout', mislukt = plek); return false } finally { wacht = null }
  }
  /** Daarna sta je op het vak met de film, niet op een knop: op 'Sta op' liet de spatiebalk je opstaan in plaats van de film pauzeren. Tab brengt je bij de knoppen. */
  async function neemPlaats() {
    bediening.ontgrendel();   // in de klik zelf: dan mag de film straks vanzelf met geluid beginnen
    if (!await wachtOp('stoel', zaal.stoelKlaar) || s.zit) return;
    s.zit = true; tik(); zetWekker(); houdWakker(); if (s.zit) vak.focus({ preventScroll: true });
  }
  function staOp() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    bediening.stop(); Object.assign(s, NIEUW); clearTimeout(wekker); slot?.release(); tik(); el('b-neem').focus({ preventScroll: true });
  }
  /** Je scherm gaat niet uit terwijl je zit te wachten. Tijdens de film zorgt de browser daar zelf al voor. */
  async function houdWakker() {
    if (!s.zit || slot || !navigator.wakeLock) return;
    try { slot = await navigator.wakeLock.request('screen'); slot.addEventListener('release', () => { slot = null }); if (!s.zit) slot.release() } catch (e) {}   // mag niet, bijvoorbeeld als je accu bijna leeg is
  }

  registerActions({
    zaalNeem: () => eenKeer('zaalNeem', neemPlaats),
    zaalSta: staOp,
    zaalOpnieuw: () => (mislukt === 'stoel' ? neemPlaats() : wachtOp('deur', zaal.laad))
  });
  opVoorgrond(() => { tik(); houdWakker() });
  setInterval(tik, 250); tik();
  wachtOp('deur', zaal.laad);

  if (import.meta.env?.DEV) import('./proef.js').then(({ maakProef }) => maakProef(vak, film, begin => {
    bediening.stop(); Object.assign(s, { ...NIEUW, zit: s.zit, begin }); tik(); if (s.zit) zetWekker();
  }));
}
