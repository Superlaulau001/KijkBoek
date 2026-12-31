// Een datum in drie vakjes: dag, maand en jaar (docs/stijl.md). Is een vakje vol, dan ga je vanzelf door naar het volgende. Of de datum klopt weet het onderdeel zelf.
// Op een telefoon blijft het toetsenbord intussen bij het vakje waar je begon: gaat het echt naar een ander veld, dan wisselt iOS heel even van toetsenbord, en een
// tik van net dat moment telt niet. Wie zijn geboortedatum vlot intikt was zo een cijfer kwijt. Pas als je even wacht gaat het er echt heen, ook voor VoiceOver.
import { naarVeld } from '../core/toetsenbord.js';
import { invulVeld } from './invulveld.js';

const NAMEN = ['dag', 'maand', 'jaar'], LANG = [2, 2, 4], RUST = 700;
/** Een dag begint nooit met een 4, en een maand nooit met een 2: dan is het vakje na één cijfer al vol. */
const isVol = (w, i) => w.length >= LANG[i] || (i < 2 && +w > [3, 1][i]);
const vakkenVan = veld => [...veld.closest('.idatum').querySelectorAll('input')];

/** naam en leeg = {dag, maand, jaar}: wat erboven staat, en wat er staat zolang je niets typte. id = het begin van de id's ('p-' → p-dag). De browser mag dit niet onthouden. */
export const datumVak = ({ id, naam, leeg, waarde }) => `<div class="idatum">${NAMEN.map(k => invulVeld({ id: id + k, naam: naam[k], leeg: leeg[k], waarde: waarde[k], ring: false,
  attrs: { name: k, inputmode: 'numeric', pattern: '[0-9]*', autocomplete: 'off', enterkeyhint: 'next' } })).join('')}</div>`;

/** Cijfers erbij vanaf vakje i. vers = wat daar al stond, gaat weg. */
function erbij(w, i, cijfers, vers) {
  for (const c of cijfers) { if (!vers && isVol(w[i], i)) break; w[i] = (vers ? '' : w[i]) + c; vers = false; if (i < 2 && isVol(w[i], i)) { i++; vers = true } }
  return { w, i, vers };
}
/** Wat er na een toets in de vakjes staat. was = [dag, maand, jaar] van ervoor; hier = het vakje waar het toetsenbord bij hoort, met staat = wat daar nu in staat; i en
 *  vers = waar je volgende cijfer komt, en of het vervangt wat daar al stond; wis = je haalde iets weg. → {w, i, vers} */
export function verdeel(was, { hier, i = hier, vers = false }, staat, wis = false) {
  const w = [...was], had = w[hier]; staat = staat.replace(/\D/g, '');
  if (!wis && staat !== had && staat.startsWith(had)) return erbij(w, i, staat.slice(had.length), vers);
  if (wis && i > hier && (w[i] || i - 1 > hier)) { const j = w[i] ? i : i - 1; w[j] = vers && w[i] ? '' : w[j].slice(0, -1); return { w, i: j, vers: false } }
  w[hier] = staat.slice(0, LANG[hier]); const door = !wis && staat !== had && hier < 2 && isVol(w[hier], hier); return { w, i: hier + door, vers: door };
}

let elders = null;   // {veld, i, vers, klok}: je cijfers komen in vakje i, en het toetsenbord hoort nog bij dit veld
function teken() {
  for (const el of document.querySelectorAll('.idatum input')) { const vak = el.closest('.ivak'); vak.classList.toggle('nu', elders?.i === NAMEN.indexOf(el.name)); vak.classList.toggle('elders', elders?.veld === el) }
}
function stop() { if (!elders) return; clearTimeout(elders.klok); elders = null; teken() }
/** Naar dit vakje. alles = wat je typt vervangt wat er staat. */
export function naarVak(veld, alles) { stop(); naarVeld(veld); if (alles) veld.select(); else veld.setSelectionRange(veld.value.length, veld.value.length) }
for (const soort of ['focusout', 'pointerdown']) document.addEventListener(soort, e => { if (e.target === elders?.veld) stop() });   // je kiest zelf een vakje, of het toetsenbord gaat weg

/** Je typte of wiste iets in dit veld. was = {dag, maand, jaar} van ervoor; vinger = er is een toetsenbord op het scherm. → {dag, maand, jaar}, en klaar = je maakte net het jaar af */
export function typDatum(veld, was, { wis = false, vinger = false } = {}) {
  if (elders?.veld !== veld) stop();
  const vakken = vakkenVan(veld), hier = vakken.indexOf(veld), { w, i, vers } = verdeel(NAMEN.map(k => was[k]), { hier, i: elders?.i, vers: elders?.vers }, veld.value, wis);
  vakken.forEach((v, j) => { if (v.value !== w[j]) v.value = w[j] });
  if (i === hier) stop(); else if (!vinger) naarVak(vakken[i], vers);
  else { clearTimeout(elders?.klok); elders = { veld, i, vers, klok: setTimeout(() => { if (document.activeElement === veld) naarVak(vakken[i], vers); else stop() }, RUST) }; teken() }
  return { dag: w[0], maand: w[1], jaar: w[2], klaar: w[2] !== was.jaar && isVol(w[2], 2) };
}
/** Nog verder wissen in een leeg vakje: terug naar het vorige. → true als dat kon */
export function wisTerug(veld) { const vorig = veld.value ? null : vakkenVan(veld)[NAMEN.indexOf(veld.name) - 1]; if (vorig) naarVak(vorig); return !!vorig }
