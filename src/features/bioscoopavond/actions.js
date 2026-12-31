// De bediening van de speler: de knoppen, en wat er in beeld komt als de film begint, hapert, stopt of klaar is.
import { registerActions } from '../../core/actions.js';
import { isOnline, opOffline, opOnline } from '../../core/levensloop.js';
import { gekozenOndertitel, midden, minutenOver, ondertitels, zetOndertitel } from './logic.js';
import { maakSpeler, volScherm } from './speler.js';
import { toon, toonOndertitels } from './screen.js';

const RUST = 3000;      // zo lang na je laatste beweging gaan de knoppen weg
const GEDULD = 20000;   // zo lang mag het laden duren voordat we zeggen dat het niet lukt

/**
 * Maakt de speler op de pagina die er al staat (paginaHtml in screen.js, of zaalHtml in zaal/screen.js).
 * In de zaal begint en eindigt de film vanzelf, op de klok. zaal = { film(): waar de film nu hoort te zijn, bijEinde(): de film is klaar }.
 * → wat de zaal zelf aanstuurt: ontgrendel, klaarzetten, begin(vanaf), stop, en opening(ja) = het gordijn gaat open, dus de knoppen mogen al weg.
 */
export function bedien(film, zaal = null) {
  const el = id => document.getElementById(id), video = el('b-film'), vak = el('b-speler'), taal = el('b-taal');
  const s = { begonnen: false, klik: false, laadt: false, lang: false, kapot: false, rust: false, tv: false, opening: false };   // zie midden() in logic.js
  let wat = '', keuze = '', tik = {}, rustklok = 0, laadklok = 0;
  const speler = maakSpeler(video, film.src, () => { s.kapot = true; if (video.error || video.readyState < 3) laden(true); werkBij() }, () => { if (zaal) zet({ klik: true }) });

  /** Is er een film om te pauzeren? In de zaal niet meer als hij klaar is: dan gaat het gordijn dicht. */
  const kanPauze = () => s.begonnen && wat !== 'fout' && wat !== 'klik' && !(zaal && video.ended);
  function werkBij() {
    wat = midden({ ...s, manier: speler.manier, einde: video.ended, online: isOnline() });
    if (zaal && (wat === 'start' || wat === 'einde')) wat = '';   // daar zorgt de zaal zelf voor
    toon({
      midden: wat, balk: kanPauze(), stil: s.rust && !wat && (!video.paused || s.opening), speelt: !video.paused, dempt: video.muted,
      vol: !!document.fullscreenElement, tv: s.tv, minuten: video.ended ? null : minutenOver(video.duration, video.currentTime)
    });
  }
  const zet = nieuw => { Object.assign(s, nieuw); werkBij() };

  /** De film staat stil omdat hij moet laden, of juist niet meer. Duurt het te lang, dan zeggen we het; ondertussen probeert de speler het gewoon door. */
  function laden(ja) {
    if (ja === s.laadt) return;
    clearTimeout(laadklok); if (ja) laadklok = setTimeout(() => zet({ lang: true }), GEDULD);
    zet({ laadt: ja, lang: false });
  }
  /** Je beweegt, tikt of typt: de knoppen komen in beeld, en gaan even later weer weg als de film loopt. */
  function wakker() {
    clearTimeout(rustklok); rustklok = setTimeout(() => zet({ rust: true }), RUST);
    if (s.rust) zet({ rust: false });
  }
  function begin(laad) { Object.assign(s, { begonnen: true, klik: false, laadt: false, kapot: false }); laden(true); if (!zaal) wakker(); laad() }
  /** De knop midden in beeld verdwijnt als je erop drukt. Met het toetsenbord en VoiceOver ga je daarom verder bij de pauzeknop. */
  function naKlik(doe) { doe(); el('b-pauze').focus() }

  registerActions({
    bioStart: () => naKlik(() => begin(zaal ? () => speler.begin(zaal.film()) : speler.start)),
    bioOpnieuw: () => naKlik(() => begin(speler.opnieuw)),
    bioNogEens: () => naKlik(speler.pauze),
    bioPauze: speler.pauze,
    bioGeluid: speler.geluid,
    bioVol: () => volScherm(vak, video),
    bioTv: () => video.webkitShowPlaybackTargetPicker(),
    /** Op het beeld zelf: met een muis is dat pauze of verder. Met een vinger komen of gaan alleen de knoppen, zoals in elke speler. */
    bioBeeld() {
      if (tik.vinger && tik.dicht) wakker();
      else if (!kanPauze()) return;
      else if (tik.vinger) zet({ rust: true });
      else speler.pauze();
    }
  });
  vak.addEventListener('pointerdown', e => {
    tik = { vinger: e.pointerType === 'touch', dicht: vak.classList.contains('stil') };
    if (!tik.vinger || !tik.dicht) wakker();   // waren de knoppen weg, dan wachten we bij een vinger op bioBeeld: anders druk je meteen op een knop die je nog niet zag
  });
  vak.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') wakker() });
  document.addEventListener('keydown', e => {
    wakker();
    if (e.key !== ' ' || !kanPauze() || e.target.closest('button, select, a')) return;   // sta je op een knop, dan drukt de spatiebalk die in
    e.preventDefault(); speler.pauze();
  });
  document.addEventListener('fullscreenchange', werkBij);
  // In de zaal, met een vinger naast de film: ook dan komen of gaan de knoppen. Op de film zelf doet bioBeeld dat.
  if (zaal) vak.addEventListener('click', e => { if (e.target === vak && tik.vinger) { if (tik.dicht) wakker(); else zet({ rust: true }) } });

  const luister = (namen, fn) => namen.split(' ').forEach(naam => video.addEventListener(naam, fn));
  luister('waiting', () => laden(true));
  luister('playing pause ended', () => laden(false));
  luister('playing', () => { s.klik = false });
  luister('play playing pause ended volumechange timeupdate durationchange', werkBij);
  luister('webkitplaybacktargetavailabilitychanged', e => zet({ tv: e.availability === 'available' }));   // er is een tv met AirPlay in de buurt (alleen Safari)
  opOffline(werkBij);
  if (zaal) luister('ended', zaal.bijEinde);
  // Het internet is terug: vanzelf verder waar je was. Wacht je in de zaal nog op het begin, dan zetten we de film alleen weer klaar: beginnen doet hij op de klok.
  opOnline(() => {
    if (s.begonnen) { if (s.laadt) begin(speler.opnieuw) }
    else if (s.kapot) { laden(false); s.kapot = false; speler.klaarzetten(0) }
  });

  // Ondertitels. Alleen ons menu kiest, behalve in de speler van Apple (volledig scherm op een iPhone): die heeft een eigen menu, en dat nemen we over.
  const sporen = video.textTracks;
  const bijSporen = () => { zetOndertitel(sporen, keuze); toonOndertitels(ondertitels(sporen), keuze) };
  for (const naam of ['addtrack', 'removetrack']) sporen.addEventListener(naam, bijSporen);
  sporen.addEventListener('change', () => { if (video.webkitDisplayingFullscreen) keuze = gekozenOndertitel(sporen); bijSporen() });
  taal.addEventListener('change', () => { keuze = taal.value; bijSporen() });

  werkBij();
  return {
    ontgrendel: speler.ontgrendel, klaarzetten: speler.klaarzetten,
    begin: vanaf => begin(() => speler.begin(vanaf)),
    stop() { clearTimeout(laadklok); Object.assign(s, { begonnen: false, klik: false, laadt: false, lang: false, kapot: false }); speler.stop(); werkBij() },
    opening(ja) { if (ja !== s.opening) zet({ opening: ja }) }
  };
}
