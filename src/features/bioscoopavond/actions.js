// De bediening van de speler: de knoppen, en wat er in beeld komt als de film begint, hapert, stopt of klaar is.
import { registerActions } from '../../core/actions.js';
import { isOnline, opOffline, opOnline } from '../../core/levensloop.js';
import { gekozenOndertitel, midden, minutenOver, ondertitels, zetOndertitel } from './logic.js';
import { maakSpeler, volScherm } from './speler.js';
import { toon, toonOndertitels } from './screen.js';

const RUST = 3000;      // zo lang na je laatste beweging gaan de knoppen weg
const GEDULD = 20000;   // zo lang mag het laden duren voordat we zeggen dat het niet lukt

/** Maakt de speler op de pagina die er al staat (paginaHtml in screen.js). */
export function bedien(film) {
  const el = id => document.getElementById(id), video = el('b-film'), vak = el('b-speler'), taal = el('b-taal');
  const s = { begonnen: false, laadt: false, lang: false, kapot: false, rust: false, tv: false };   // zie midden() in logic.js
  let wat = '', keuze = '', tik = {}, rustklok = 0, laadklok = 0;
  const speler = maakSpeler(video, film.src, () => { s.kapot = true; if (video.error || video.readyState < 3) laden(true); werkBij() });

  function werkBij() {
    wat = midden({ ...s, manier: speler.manier, einde: video.ended, online: isOnline() });
    toon({
      midden: wat, balk: s.begonnen && wat !== 'fout', stil: s.rust && !wat && !video.paused, speelt: !video.paused, dempt: video.muted,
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
  function begin(laad) { Object.assign(s, { begonnen: true, laadt: false, kapot: false }); laden(true); wakker(); laad() }
  /** De knop midden in beeld verdwijnt als je erop drukt. Met het toetsenbord en VoiceOver ga je daarom verder bij de pauzeknop. */
  function naKlik(doe) { doe(); el('b-pauze').focus() }
  const kanPauze = () => s.begonnen && wat !== 'fout';

  registerActions({
    bioStart: () => naKlik(() => begin(speler.start)),
    bioOpnieuw: () => naKlik(() => begin(speler.opnieuw)),
    bioNogEens: () => naKlik(speler.pauze),
    bioPauze: speler.pauze,
    bioGeluid: speler.geluid,
    bioVol: () => volScherm(vak, video),
    bioTv: () => video.webkitShowPlaybackTargetPicker(),
    /** Op het beeld zelf: met een muis is dat pauze of verder. Met een vinger komen of gaan alleen de knoppen, zoals in elke speler. */
    bioBeeld() {
      if (!kanPauze()) return;
      if (!tik.vinger) speler.pauze();
      else if (tik.dicht) wakker();
      else zet({ rust: true });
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

  const luister = (namen, fn) => namen.split(' ').forEach(naam => video.addEventListener(naam, fn));
  luister('waiting', () => laden(true));
  luister('playing pause ended', () => laden(false));
  luister('play playing pause ended volumechange timeupdate durationchange', werkBij);
  luister('webkitplaybacktargetavailabilitychanged', e => zet({ tv: e.availability === 'available' }));   // er is een tv met AirPlay in de buurt (alleen Safari)
  opOffline(werkBij);
  opOnline(() => { if (s.laadt) begin(speler.opnieuw) });   // het internet is terug: vanzelf verder waar je was

  // Ondertitels. Alleen ons menu kiest, behalve in de speler van Apple (volledig scherm op een iPhone): die heeft een eigen menu, en dat nemen we over.
  const sporen = video.textTracks;
  const bijSporen = () => { zetOndertitel(sporen, keuze); toonOndertitels(ondertitels(sporen), keuze) };
  for (const naam of ['addtrack', 'removetrack']) sporen.addEventListener(naam, bijSporen);
  sporen.addEventListener('change', () => { if (video.webkitDisplayingFullscreen) keuze = gekozenOndertitel(sporen); bijSporen() });
  taal.addEventListener('change', () => { keuze = taal.value; bijSporen() });

  werkBij();
}
