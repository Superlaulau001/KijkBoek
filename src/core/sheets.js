// Sheets: schermen die van onderen openschuiven, met een stapel (terugknop) en omlaag vegen om te sluiten.
// Een feature registreert de tekenfunctie met router.registerSheet('soort', desc => openSheet(html)),
// en opent hem met show({k:'soort', ...}). desc is het 'beschrijvings'-object van dat sheet; het
// mag eigen staat bewaren (zoals desc.confirm), want het blijft op de stapel staan.
import { $, zetHtml, vergeetHtml, stopScroll, focusKnop, maakVolger, onthoudFocus, onthoudTypen } from './dom.js';
import { rijStanden, zetRijen } from './tabstand.js';
import { getSheet, genavigeerd, accountUitleg, accountVoor } from './router.js';
import { registerActions } from './actions.js';
import { sheetTop } from '../ui/sheet.js';
import { feedback } from './feedback/index.js';
import { naarBesluit, zelfdeScherm } from './stapel.js';
import { werk } from './meting/index.js';
import { isGroot, isLaptop, opGroot } from './groot.js';
import { toast } from './toast.js';
import { t } from './i18n/index.js';

let stack = [], getekend = null;   // getekend = het scherm (desc) dat nu in het venster staat
let sluitT = 0, keer = 0;           // sluitT: het venster glijdt nu weg; keer: telt openen en sluiten, voor de beelden die nog komen
let sleept = false, verversNa = false;   // sleept: je veegt het venster nu omlaag; verversNa: er kwamen intussen nieuwe gegevens
let terugFocus = null;                   // VoiceOver/toetsenbord: terug naar de knop waar je het venster mee opende
const volg = maakVolger();               // en binnen het venster: op de knop waar je op stond
const refreshers = new Map(), openHooks = [], closeHooks = [], showHooks = [], wisselHooks = [];

/** Het bovenste sheet (desc), of undefined. */
export const topS = () => stack[stack.length - 1];
/** Het sheet onder het bovenste, of undefined. */
export const belowTop = () => stack[stack.length - 2];
export const stackSize = () => stack.length;

/** Seintje bij openen/sluiten van de sheet-laag (bijv. om video te pauzeren). */
export const onSheetOpen = fn => { openHooks.push(fn); };
export const onSheetClose = fn => { closeHooks.push(fn); };
/** Seintje vlak voordat er een scherm komt, ook als er al een open is. Voor een eigen laag erboven die dan weg moet (de losse zegel). */
export const onShow = fn => { showHooks.push(fn); };
/** Er staat een ander scherm in het venster dan net. */
export const onWissel = fn => { wisselHooks.push(fn); };

/**
 * Wat er moet gebeuren met een open sheet als er nieuwe gegevens binnenkomen.
 * Zonder registratie: niets. Geef keepTop mee om hem gewoon opnieuw te tekenen.
 */
export const registerSheetRefresh = (soort, fn) => { refreshers.set(soort, fn); };

/** Wat onder het venster ligt even uitzetten, ook voor VoiceOver. Met tabbalk blijft de tabbalk werken. Geen aria-modal="true" op een venster:
 *  dan leest een schermlezer de meldingen (#toast en #savebar staan erbuiten) niet voor. */
let onder = [false, false]; const lagen = new Map();
const zetUit = () => { const laag = lagen.size > 0; $('#scroller').inert = laag || onder[0]; $('#tabs').inert = laag || onder[1]; $('#sheet').inert = laag };
const eronder = (uit, tabs) => { onder = [uit, uit && !tabs]; zetUit() };
/** Een eigen laag boven alles (de losse zegel, de inlogpoort, het privacybeleid): alles eronder uit zolang hij er is. Gaat er intussen
 *  een venster open of dicht, of ligt er nog een laag, dan klopt het daarna nog steeds. */
export const bovenlaag = (aan, wie, sluit) => { if (aan) lagen.set(wie, sluit); else lagen.delete(wie); zetUit() };
/** Alle eigen lagen dicht die zichzelf kunnen sluiten: de inlogpoort komt eroverheen, en na het inloggen moeten ze er niet nog staan. */
export const sluitLagen = () => [...lagen.values()].forEach(sluit => sluit && sluit());

/** Een schermlezer noemt een venster bij zijn kop. Zonder kop: 'dialoogvenster', en verder niets. Ook aanroepen als alleen de titel verandert. */
export function noemVenster() { const p = $('#panel'), kop = p.querySelector('h1,h2,h3')?.textContent.trim(); if (kop) p.setAttribute('aria-label', kop); else p.removeAttribute('aria-label') }
/** De focus het venster in: naar de titel. Gaf het scherm zelf al iets de focus, dan blijft dat zo. */
function focusErin(p) {
  if (p.contains(document.activeElement)) return;
  const k = p.querySelector('h1,h2,h3') || p.querySelector('button'); if (!k) return;
  if (k.tagName !== 'BUTTON') k.tabIndex = -1;
  k.focus({ preventScroll: true });
}

/* Een laptop heeft plek voor twee dingen. mag(desc) → true = dit scherm mag naast de lijst staan waar je het koos (een gesprek naast je gesprekken).
   De lijst blijft dan gewoon werken, en wat je daar kiest komt in de plaats van wat er openstond. toon(desc) = dit staat er nu naast (of null). */
const naasten = [], wortel = () => document.documentElement?.classList;
export const registerNaast = (mag, toon) => { naasten.push({ mag, toon }); };
const naastLijst = d => isLaptop() && !!d && naasten.some(n => n.mag(d));
/** Staat er nu een scherm naast de lijst? */
export const isNaast = () => stack.length > 0 && $('#sheet').classList.contains('naast');   // bij het sluiten houdt hij de klasse nog even, om op zijn plek te vervagen
let uitLijst = false;   // was de laatste klik in de pagina zelf, en niet in het venster?
document.addEventListener('click', e => { uitLijst = !!e.target.closest?.('#scroller') }, true);

/* Op een groot scherm ligt een korte vraag als klein venster over de pagina waar je was (een film, een gesprek). Er is maar één #panel, dus die pagina zelf
   schuift zolang in een tweede vak (.achter). Zo blijft ze te zien, en staat ze er na het sluiten weer precies zo, ook met wat je er net typte.
   Op een telefoon alleen als het venster dat zelf wil (desc.over). Anders sluit je daar met wegvegen alles, dus ook de film eronder. */
const over = d => isGroot() || !!d?.over;
const paginas = new WeakSet();       // de schermen die de hele pagina vullen; de rest is een klein venster
let achter = null, overgang = '';    // achter: {el, d, html, y: hoe ver je er gescrold was}. overgang: hoe het nieuwe scherm in beeld komt (zie navAnim)
const paginaIn = rij => rij.filter(d => paginas.has(d)).pop();
function ruimAchter() { achter?.el.remove(); achter = null }

/** Er komt een ander scherm in #panel. Twee films waarvan nog niets bekend is geven dezelfde html, terwijl de eerste intussen is bijgewerkt
 *  (refreshFilm). Daarom begint een ander scherm altijd vers; anders bleven zijn poster en verhaal staan onder de titel van de tweede. */
function wissel(p, d, klein) {
  const html = p.__kbHtml; vergeetHtml(p); overgang = '';
  if (achter?.d === d && !klein) { p.replaceChildren(...achter.el.childNodes); p.__kbHtml = achter.html; overgang = 'geen' }
  else if (klein && paginas.has(getekend) && stack.includes(getekend)) {
    ruimAchter(); const el = document.createElement('div'), y = p.scrollTop;
    el.className = p.className + ' achter'; el.inert = true; el.append(...p.childNodes); $('#sheet').prepend(el);
    achter = { el, d: getekend, html, y }; overgang = 'opkomst';
  }
  getekend = d;
}

/** Zet html in het sheet en schuif het open als het dicht was. opt: {tall, full, kaal, tabs, smal}. kaal = over het hele scherm en zonder
 *  greep en terugknop: het scherm tekent zelf een knop met data-act="back" (filmscherm). tabs = de tabbalk blijft staan en werkt. */
export function openSheet(html, opt = {}) {
  const s = $('#sheet'), p = $('#panel'), d = topS(), klein = over(d) && !opt.kaal, tabs = !!opt.tabs || (!!opt.kaal && isGroot());   // links is er altijd plek voor het menu
  if (!d) return;   // intussen gesloten
  if (opt.kaal) paginas.add(d); else paginas.delete(d);
  const pagina = opt.kaal ? d : klein ? paginaIn(stack) : null, naast = naastLijst(pagina);
  const ander = d !== getekend, a = focusKnop(), weer = volg(p);   // a: alleen als je VoiceOver of een toetsenbord gebruikt
  // Niet als hetzelfde scherm opnieuw getekend wordt onder een eigen laag (Snel raten, het spel): de knop in die laag is straks weg, en je kwam ergens anders vandaan.
  if (a && !p.contains(a) && (ander || !lagen.size)) terugFocus = onthoudFocus(a.closest('#scroller,#tabs') || document.body);
  if (ander) { wissel(p, d, klein); a?.blur(); wisselHooks.forEach(f => f()) }   // blur: de focus hoort bij het oude scherm
  if (achter && (!klein || !stack.includes(achter.d))) ruimAchter();
  if (!s.classList.contains('open')) feedback('sheet-open');
  p.className = 'panel' + (opt.tall ? ' tall' : '') + (opt.full ? ' full' : '') + (opt.kaal ? ' kaal' : '') + (opt.smal ? ' smal' : '');
  s.classList.toggle('met-tabs', tabs);
  s.classList.toggle('naast', naast); s.classList.toggle('eerste', stack[0] === (pagina || d)); wortel()?.toggle('naast', naast);
  if (achter) achter.el.scrollTop = achter.y;   // pas als de klassen kloppen: op een laptop stond hij anders een regel te hoog
  naasten.forEach(n => n.toon(naast ? stack[0] : null));
  $('#savebar').classList.toggle('insheet', !tabs);   // met tabbalk staat de melding gewoon daarboven
  zetHtml(p, (opt.kaal ? '' : sheetTop(stack.length > 1 && !(klein && paginas.has(belowTop())))) + html);   // boven een pagina is het kruisje genoeg
  noemVenster();
  eronder(!naast || klein, tabs);
  if (s.hidden || sluitT) {
    // Ook als het vorige venster nog wegglijdt: dan komt het weer omhoog. Zonder dat verdween het nieuwe scherm meteen, terwijl
    // de pagina eronder uit bleef staan: niets reageerde meer tot je de app opnieuw startte.
    if (sluitT) { clearTimeout(sluitT); weggegleden() }
    stopScroll(p, 0); stopScroll($('#scroller'), $('#scroller').scrollTop);   // de pagina eronder rolt niet door
    s.hidden = false; openHooks.forEach(f => f());
    const k = ++keer;
    requestAnimationFrame(() => requestAnimationFrame(() => { if (k === keer) s.classList.add('open') }));   // intussen al gesloten: niet
  }
  if (!ander) weer(() => focusErin(p)); else if (a) focusErin(p);
}

const NAV = ['navin', 'navback', 'opkomst'];
/** Verder schuift van rechts in beeld, terug van links. Een klein venster over een pagina komt op, en de pagina erachter stond er al. */
function navAnim(dir) {
  const p = $('#panel'); p.classList.remove(...NAV); if (overgang === 'geen' || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  void p.offsetWidth; p.classList.add(overgang || dir);
  clearTimeout(navAnim.t); navAnim.t = setTimeout(() => p.classList.remove(...NAV), 460);
}

/** Waar een scherm begint: bovenaan, of onderaan als het zelf desc.onder zet (een gesprek). */
const plek = (d, y) => y ?? (d.onder ? $('#panel').scrollHeight : 0);

/** Het venster staat er in één keer, zonder omhoog te schuiven. */
function staatEr() { wortel()?.add('direct'); $('#sheet').classList.add('open'); setTimeout(() => wortel()?.remove('direct'), 400) }

/** Toon een sheet. replace = vervang het bovenste; fresh = begin een nieuwe stapel; meteen = zonder beweging: er lag net nog iets over het hele scherm (de inlogpoort). */
export function show(desc, { replace = false, fresh = false, meteen = false } = {}) {
  if (uitLijst && topS() && isNaast() && naastLijst(desc)) { if (zelfdeScherm(topS(), desc)) return; fresh = true }
  showHooks.forEach(f => f());
  const was = [...stack], push = !fresh && !replace && !$('#sheet').hidden && stack.length > 0;
  if (fresh || $('#sheet').hidden) stack = [];
  if (replace) stack.pop();
  if (push) Object.assign(stack[stack.length - 1], { sc: $('#panel').scrollTop, focus: onthoudFocus($('#panel')) });
  stack.push(desc);
  if (!lukt(desc)) { stack = was; return }   // dan blijft staan wat er stond
  stopScroll($('#panel'), plek(desc));
  if (meteen) staatEr(); else if (push) navAnim('navin');
}

/** Eén sheet terug (of sluiten als het de laatste was). */
export function back() { stack.pop(); if (!stack.length || !lukt(topS())) return closeSheet(); const d = topS(); stopScroll($('#panel'), plek(d, d.sc)); d.focus?.(); navAnim('navback'); genavigeerd() }

/** Naar een scherm, of terug als het net onder het bovenste staat (zo stapelen gesprek en Samen niet eindeloos). */
export function naar(desc) { if (!$('#sheet').hidden && naarBesluit(belowTop(), desc) === 'terug') back(); else show(desc) }

/** Teken het bovenste sheet opnieuw. Is het intussen gesloten (een antwoord dat laat komt), dan is er niets te tekenen. */
export function drawTop() {
  const d = topS(), heel = stack; if (!d) return;
  // terug bij een klein venster: de pagina eronder is intussen weg, dus die eerst weer neerzetten
  const onder = over(d) && d !== getekend && !paginas.has(d) && paginaIn(stack);
  if (onder && onder !== getekend && onder !== achter?.d) { stack = heel.slice(0, heel.indexOf(onder) + 1); try { drawTop(); $('#panel').scrollTop = onder.sc || 0 } finally { stack = heel } }
  const klaar = werk('sheet ' + d.k); try { getSheet(d.k, d)(d) } finally { klaar() }
}

/** Tekenen, met een melding als dat misgaat: anders lijkt een knop gewoon niets te doen. */
function lukt(d) {
  try { drawTop(); return true }
  catch (e) { console.error(`Scherm '${d.k}' tekenen mislukt:`, e); if (getekend === d) return true; toast(t('ui.storing.scherm.titel')); return false }
}

/** Teken het bovenste sheet opnieuw en houd de scrollpositie, ook van de rijen die je opzij schoof. Klopt die nog, dan blijft hij met rust: hem nog eens zetten
 *  houdt een venster tegen dat net ergens heen rolt. */
export function keepTop() { const p = $('#panel'), y = p.scrollTop, rijen = rijStanden(p); drawTop(); if (p.scrollTop !== y) p.scrollTop = y; zetRijen(rijen, p) }

/** De open vensters van onder naar boven, en ze in één keer goed zetten: de terugknop van de browser (core/adres.js) kan meer stappen tegelijk doen. */
export const stapel = () => [...stack];
export function zetStapel(nieuw, { stil = false } = {}) {
  const d = nieuw[nieuw.length - 1], was = topS(); if (!d) return closeSheet();
  showHooks.forEach(f => f());
  const terug = stack.includes(d); if (was) Object.assign(was, { sc: $('#panel').scrollTop, focus: onthoudFocus($('#panel')) });
  stack = [...nieuw]; drawTop(); stopScroll($('#panel'), plek(d, d.sc)); if (terug) d.focus?.();
  if (was && was !== d && !stil) navAnim(terug ? 'navback' : 'navin');
}

/** Na het wegglijden: wat het vegen op het venster zette, weer weg. */
function weggegleden() { sluitT = 0; for (const e of [$('#panel'), $('.scrim')]) { e.style.transform = ''; e.style.transition = ''; e.style.opacity = '' } }

export function closeSheet() {
  const s = $('#sheet'); if (s.hidden) stack = []; if (s.hidden || sluitT) return;   // sluit een scherm zichzelf voordat het open was, dan blijft er niets achter
  const p = $('#panel'), sc = $('.scrim');
  if (p.style.transform) p.style.transform = 'translate3d(0,100%,0)';
  sc.style.opacity = '';
  eronder(false);
  s.classList.remove('open'); wortel()?.remove('naast'); stack = []; naasten.forEach(n => n.toon(null)); $('#savebar').classList.remove('insheet');
  closeHooks.forEach(f => f());
  const a = document.activeElement;
  if (a && (a === document.body || p.contains(a))) { a.blur(); terugFocus?.() }   // het toetsenbord weg; VoiceOver terug naar de knop van eerst
  terugFocus = null;
  keer++;
  // leeg als het weg is: plaatjes en teksten van een dicht scherm hoeven niet in het geheugen te blijven, ook niet na uitloggen
  sluitT = setTimeout(() => { s.hidden = true; weggegleden(); ruimAchter(); zetHtml(p, ''); getekend = null }, matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 340);
}

/** Het kruisje, 'Klaar', ernaast klikken of wegvegen. Een klein venster sluit alleen zichzelf: de pagina waar het overheen lag blijft open. */
export function sluit() {
  const onder = over(topS()) && !paginas.has(topS()) && paginaIn(stack); if (!onder) return closeSheet();
  if (!isGroot()) glijWeg($('#panel'));
  weggegleden(); zetStapel(stack.slice(0, stack.indexOf(onder) + 1));
}
/** Op een telefoon glijdt het omlaag weg. Dat is alleen nog een plaatje: de pagina eronder doet het al weer. */
function glijWeg(p) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const el = p.cloneNode(true); el.removeAttribute('id'); el.classList.remove(...NAV); el.inert = true;
  Object.assign(el.style, { height: p.offsetHeight + 'px', maxHeight: 'none', paddingBottom: getComputedStyle(p).paddingBottom }); p.after(el);   // net zo hoog, ook als het toetsenbord intussen weggaat
  void el.offsetHeight; el.style.transform = 'translate3d(0,100%,0)'; setTimeout(() => el.remove(), 340);
}

/** Escape: één ding terug. Wat je aan het typen bent gaat daar niet mee weg: dan gaat eerst alleen de cursor eruit. */
function escape(e) {
  if (e.key !== 'Escape' || e.isComposing || lagen.size || $('#sheet').hidden) return;
  if (!isGroot()) return sluit();
  const veld = e.target.matches?.('textarea, input[type="search"]') && e.target.value.trim() ? e.target : null;
  if (veld?.type === 'search') { e.preventDefault(); veld.value = ''; veld.dispatchEvent(new window.Event('input', { bubbles: true })) }
  else if (veld) veld.blur();
  else if (paginas.has(topS())) back();
  else sluit();
}

/** Na nieuwe gegevens: het open sheet bijwerken (zie registerSheetRefresh). */
export function refreshSheet() {
  if ($('#sheet').hidden || !stack.length) return;
  if (sleept) { verversNa = true; return }
  const d = topS(), fn = refreshers.get(d.k);
  if (fn && !accountUitleg(accountVoor(d), 'venster')) fn(d);
}
/** Je veegt het venster omlaag (core/sheet-veeg.js). Zolang niet opnieuw tekenen: dan bleef het halverwege hangen onder je vinger. */
export function houdVast(aan) { sleept = aan; if (!aan && verversNa) { verversNa = false; refreshSheet() } }

registerActions({ close: () => sluit(), back: () => back() });
opGroot(() => { if ($('#sheet').hidden || !stack.length) return; const typ = onthoudTypen($('#panel')); keepTop(); typ() });   // een venster van een andere maat kan ergens anders horen te staan
document.addEventListener('keydown', escape);
