// De schermen en knoppen van een groep zonder browser: een nagebootst paneel, waar ook een klein venster overheen kan (desc.over in core/sheets.js).
// Voor test/groep-leden.test.js (de verzonnen groepen) en test/groep-leden-echt.test.js (een nagebootste server). Zet zelf eerst de vlaggen.
import './browser.js';
import assert from 'node:assert/strict';

const oren = {}, vanScherm = {}, paneel = document.querySelector('#panel'); document.addEventListener = (soort, fn) => { (oren[soort] ||= []).push(fn) };
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, getComputedStyle: () => ({}), addEventListener: (soort, fn) => { (vanScherm[soort] ||= []).push(fn) } });
/** Een vak waar core/sheets.js de pagina in zet zolang er een klein venster overheen ligt. */
const vak = () => ({ childNodes: [], style: {}, classList: { remove() {} }, setAttribute() {}, removeAttribute() {}, remove() {}, append() { this.childNodes = [{ html: paneel.innerHTML }] } });
document.createElement = vak; document.querySelector('#sheet').prepend = () => {};
Object.assign(paneel, { cloneNode: vak, after() {}, replaceChildren(...l) { paneel.innerHTML = l.map(x => x.html).join('') } });
let tik = 5000; performance.now = () => tik;   // de bedenktijd tussen twee tikken (core/actions.js)
/** Even nadenken: daarna telt de tweede tik. */
export const denk = (ms = 1000) => { tik += ms };

const { dispatch, handle } = await import('../../src/core/actions.js');
export const { back, closeSheet, show, sluit, stapel, topS } = await import('../../src/core/sheets.js');
/** Wachten tot alles wat klaar kan zijn, klaar is. */
export const rust = async (n = 60) => { for (let i = 0; i < n; i++) await Promise.resolve() };

export const beeld = () => paneel.innerHTML;
/** De ledenlijst: het vak dat onder het typen los wordt bijgewerkt. */
export const lijst = () => document.querySelector('#gl-lijst').innerHTML;
/** Alleen de woorden, zoals VoiceOver ze leest: zonder plaatjes, gezichten en letters tussen de namen. Een vakje dat niet is ingevuld ('{naam}') hoort nooit in beeld. */
export function tekst(html = beeld()) {
  const t = html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<(span|li)[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/ ,/g, ',').trim();
  assert.doesNotMatch(t, /\{\w+\}|undefined|NaN|\[object|groepen\./); return t;
}
/** De rijen van de lijst in volgorde: een letter, of [naam, wat er verder staat, wat een tik doet]. */
export const rijen = (html = beeld()) => [...html.matchAll(/<li class="nletter"[^>]*>(.)<\/li>|<li(?: class="nrij")?>([\s\S]*?)<\/li>/g)].map(([, letter, rij]) => letter || [
  /<b>(.*?)<\/b>/.exec(rij)[1], [...rij.matchAll(/<small>(.*?)<\/small>/g)].map(x => x[1]).join(' '), /data-([\w-]+)="/.exec(rij)?.[1] || '']);
/** De grote knoppen van een venster: [tekst, wat hij doet]. */
export const knoppen = () => [...beeld().matchAll(/<button class="btn[^"]*"([^>]*)>(.*?)<\/button>/g)].map(([, a, naam]) => [naam, /data-(?:act="(\w+)"|(\w+)=)/.exec(a).slice(1).find(Boolean)]);

/** Een knop die in beeld staat. */
export async function druk(naam) { assert.ok(beeld().includes(`data-act="${naam}"`), `geen knop ${naam}: ${tekst()}`); const klaar = dispatch(naam); await rust(); return klaar }
/** Een knop met een waarde: tik('groepLid', 'demo-sara'). */
export async function tikOp(attr, waarde) {
  const html = attr.replace(/[A-Z]/g, x => '-' + x.toLowerCase()); assert.ok(beeld().includes(`data-${html}="${waarde}"`), `geen knop ${attr} ${waarde}: ${tekst()}`);
  handle({ dataset: { [attr]: waarde }, getAttribute: () => null }); await rust();
}
/** Het internet valt weg of komt terug, zoals het toestel dat meldt. */
export async function internet(aan) { Object.defineProperty(navigator, 'onLine', { value: aan, configurable: true }); for (const f of vanScherm[aan ? 'online' : 'offline'] || []) f({}); await rust() }
/** De app gaat naar de achtergrond, of komt weer voorop. */
export async function zien(aan) { document.visibilityState = aan ? 'visible' : 'hidden'; for (const f of oren.visibilitychange || []) f({}); await rust() }
/** Een toets op het toetsenbord terwijl je in dit veld staat. → 'dicht' als het toetsenbord dan weggaat */
export async function toets(id, key, meer = {}) { let weg = ''; const target = { id, blur() { weg = 'dicht' } }; for (const f of oren.keydown || []) f({ target, key, preventDefault() {}, ...meer }); await rust(); return weg }
/** Typen in een veld. → wat er daarna in dat veld staat */
export async function typ(id, value) { const target = { id, value }; for (const f of oren.input) f({ target }); await rust(); return target.value }
