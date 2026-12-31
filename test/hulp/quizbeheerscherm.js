// Het quizbeheer zoals het in de app draait, maar zonder browser: de echte schermen en knoppen, een nagebootst paneel en een nagebootste server
// (nepquizbeheer.js). Voor test/quizbeheer-schermen.test.js, quizbeheer-vragen.test.js en quizbeheer-prijs.test.js.
import { mem } from './browser.js';
import { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ams, nepQuizBeheer, vijftien } from './nepquizbeheer.js';

mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: ams('2027-01-18', '10:00') });
let tik = 0; performance.now = () => tik;   // de bedenktijd van 'Tik nogmaals' (core/actions.js)
const venster = {}, luister = (soort, fn) => { (venster[soort] ||= []).push(fn) };
Object.assign(globalThis, { screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, window: globalThis, addEventListener: luister, scrollTo() {}, getComputedStyle: () => ({}) });
document.body.getBoundingClientRect = () => ({ top: 0, bottom: 844 });   // er is geen toetsenbord
/** Het internet valt weg, of is er weer. */
export function internet(er) {
  Object.defineProperty(navigator, 'onLine', { value: er, configurable: true, writable: true });
  venster[er ? 'online' : 'offline'].forEach(fn => fn({})); return rust();
}
/** Een element van de pagina, en wat er in het paneel naar luistert. */
export const el = zoek => document.querySelector(zoek);
const paneel = el('#panel'), oren = {}; paneel.addEventListener = (soort, fn) => { (oren[soort] ||= []).push(fn) };
const nieuwElement = () => ({
  dataset: {}, style: {}, childNodes: [], innerHTML: '', classList: { remove() {} }, setAttribute() {}, removeAttribute() {}, remove() {},
  append() { this.childNodes = [{ html: paneel.innerHTML }] }   // core/sheets.js zet de pagina onder een klein venster (desc.over) zolang in een vak
});
/** Een canvas geeft een nieuw bestand: daar staat niets meer in van de foto zelf. */
const canvas = () => ({ getContext: () => ({ fillRect() {}, drawImage() {} }), toBlob: (klaar, type) => klaar(new Blob(['opnieuw getekend'], { type })) });
document.createElement = soort => (soort === 'canvas' ? canvas() : nieuwElement());
Object.assign(paneel, { cloneNode: nieuwElement, after() {}, replaceChildren(...l) { paneel.innerHTML = l.map(x => x.html).join('') } });
el('#sheet').prepend = () => {};
/** Een foto van het toestel, met erin waar hij gemaakt is. fotos.wacht = een belofte: zolang is het toestel nog bezig met openen. */
export const foto = (n, type = 'image/png') => new Blob([`foto ${n}, GPS 52.37 4.89`], { type }), fotos = { wacht: null };
/** De plaatjes die nu in het geheugen staan. */
export const inGeheugen = new Set(); let urls = 0;
URL.createObjectURL = () => { const u = 'blob:' + ++urls; inGeheugen.add(u); return u }; URL.revokeObjectURL = u => { inGeheugen.delete(u) };
globalThis.Image = class { naturalWidth = 1290; naturalHeight = 2796; async decode() { await fotos.wacht } };
Object.assign(el('#qb-vakken'), { children: [], replaceChildren(...l) { this.children = l } });   // de vakken met films tekenen zichzelf bij
el('#panel [data-fout]').remove = () => {};

const { flags } = await import('../../src/flags.js'); Object.assign(flags, { accounts: true, quizBeheer: true });
const { setSetting } = await import('../../src/core/settings.js'), { addTexts } = await import('../../src/core/i18n/index.js');
for (const taal of ['nl', 'en']) for (const f of ['quiz', 'chat', 'zoeken', 'account']) {
  addTexts(taal, JSON.parse(readFileSync(new URL(`../../src/features/${f}/${taal}.json`, import.meta.url), 'utf8')), f);
}
const { zetClientVoorTest } = await import('../../src/core/auth/supabase.js'), { META, clearFailed } = await import('../../src/core/tmdb/meta.js');
const { T } = await import('../../src/core/tmdb/client.js'), { _wis } = await import('../../src/features/zoeken/titels.js');
const { dispatch, handle } = await import('../../src/core/actions.js'), { back, closeSheet, show, sluit, topS } = await import('../../src/core/sheets.js');
const { bewaakVinger } = await import('../../src/core/vinger.js'), hand = {}; bewaakVinger({ addEventListener: (soort, fn) => { hand[soort] = fn } });
await import('../../src/features/quizbeheer/alles.js');
export const L = await import('../../src/features/quizbeheer/logic.js'), V = await import('../../src/features/quizbeheer/vragen.js');
export const F = await import('../../src/features/quizbeheer/films.js');
export const { vergeetBeheer: vergeetWie } = await import('../../src/features/beheer/logic.js');
export const { registerSheet } = await import('../../src/core/router.js');
export { ams, back, closeSheet, dispatch, flags, setSetting, sluit, topS, vijftien };

export const inlog = id => mem.set('kb-account', JSON.stringify({ id, email: id + '@voorbeeld.example' }));
export const klokOp = (dag, tijd) => mock.timers.setTime(ams(dag, tijd)), loop = ms => { mock.timers.tick(ms); return rust() };
/** Wachten tot alles wat klaar kan zijn, klaar is. */
export const rust = async (n = 60) => { for (let i = 0; i < n; i++) await Promise.resolve() };
/** Even nadenken: daarna telt 'Tik nogmaals'. */
export const denk = (ms = 1000) => { tik += ms };

// ---------- wat er staat ----------
export const beeld = () => paneel.innerHTML;
/** Alleen de woorden, zonder opmaak. Een vakje dat niet is ingevuld ('{naam}') hoort nooit in beeld. */
export function tekst(html = beeld()) {
  const t = html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ');
  assert.doesNotMatch(t, /\{\w+\}|undefined|NaN|\[object/); return t;
}
export const staat = (...zinnen) => zinnen.forEach(z => assert.ok(tekst().includes(z), `'${z}' staat niet in: ${tekst().slice(0, 900)}`));
export const staatNiet = (...zinnen) => zinnen.forEach(z => assert.ok(!tekst().includes(z), `'${z}' staat er wel`));

// ---------- tikken en typen ----------
export const open = async (k, meer = {}) => { show({ k, ...meer }, { fresh: true }); await rust() };
/** Een knop die in beeld staat. */
export const druk = async naam => { assert.ok(beeld().includes(`data-act="${naam}"`), `geen knop ${naam}`); dispatch(naam); await rust() };
/** Een knop met 'Tik nogmaals': tikken, nadenken, nog eens tikken. */
export const drukZeker = async naam => { await druk(naam); staat('Tik nogmaals'); denk(); await druk(naam) };
/** Een knop met een waarde: tik('qbSpeler', 'week/sanne'). */
export const tikOp = async (attr, waarde) => { handle({ dataset: { [attr]: String(waarde) }, getAttribute: () => null }); await rust() };
/** Zo'n knop, met de waarde die er op het scherm bij staat: drukOp('qb-niets') tikt op data-qb-niets="…". */
export const drukOp = attr => {
  const waarde = new RegExp(`data-${attr}="([^"]+)"`).exec(beeld())?.[1]; assert.ok(waarde, `geen knop ${attr}`);
  return tikOp(attr.replace(/-(\w)/g, (_, x) => x.toUpperCase()), waarde);
};
/** Iets invullen: typ('input', {id, value}). Geeft het veld terug, zoals het scherm het achterliet. meer = wat er verder nog in de gebeurtenis zit. */
export const typ = async (soort, veld, meer = {}) => {
  const target = { dataset: {}, style: {}, blur() {}, ...veld }; for (const f of oren[soort]) f({ target, preventDefault() {}, ...meer }); await rust();
  return target;
};
/** Een vinger op het scherm: vinger('pointerdown'), en los met vinger('pointerup'). */
export const vinger = soort => hand[soort]({});
/** Wat de laatste melding onder in beeld zei. */
export const melding = () => tekst(el('#toast').innerHTML + el('#toast').textContent);
export const zonderMelding = () => Object.assign(el('#toast'), { innerHTML: '', textContent: '' });
/** Foto's kiezen, zoals in het venster van de iPhone. */
export const kiesFotos = async (...l) => { await typ('change', { id: 'qb-beeld', files: l, value: 'x' }); await rust(200) };
/** Alleen verzoeken met deze naam blijven onderweg, tot je de functie aanroept die je krijgt. */
export function houdVast(s, naam) {
  let los; const tot = new Promise(r => { los = r }); s.wacht = n => (n === naam ? tot : null); return () => { s.wacht = null; los(); return rust(200) };
}

// ---------- de server ----------
const SPELERS = [['sanne', 'Sanne', .95], ['bo', 'Bo', .8], ['kim', 'Kim', .7], ['tim', 'Tim', .6], ['ali', 'Ali', .5], ['lot', 'Lot', .4]];
/** Een server met de week van maandag 18 januari 2027. dag en tijd: hoe laat het is op dit toestel. o: kolommen van die week, speel (ze hebben gespeeld) en
 *  loopt (zoveel ms loopt dit toestel voor op de server). → {s, w} */
export async function begin(dag, tijd, { speel = false, loopt = 0, ...o } = {}) {
  klokOp(dag, tijd); const s = nepQuizBeheer({ nu: () => Date.now() - loopt });
  const w = s.week('2027-01-18', { films: [101, 102, 103, 104, 105, 106], vragen: vijftien(), ...o }); s.week('2027-01-25', { genre: 'komedie' });
  s.erbij(w, SPELERS.map(([naam, toon, goed]) => [naam, toon, speel ? goed : null]));
  const { rpc } = s.client; s.client.rpc = (naam, args) => (naam === 'ben_ik_beheerder' ? Promise.resolve({ data: s.beheerder, error: null }) : rpc(naam, args));
  s.keren = naam => s.log.filter(x => x === naam).length;
  zetClientVoorTest(s.client); await L.laad(); return { s, w };
}
export const openWeek = async w => { await L.laadWeek(w.id); await open('quizWeek', { id: w.id }) };
/** TMDB, zoals de app er via onze server bij komt. films = {nummer: titel}. → {stuk}: zet die op true voor een storing. Zonder dit staan alleen de titels uit
 *  schoon() op het toestel. */
export function nepTmdb(s, films) {
  const t = { stuk: false }, lijst = Object.entries(films).map(([id, title]) => ({ id: +id, title, original_title: title }));
  const een = ({ pad, params }) => {
    const nr = /^\/movie\/(\d+)$/.exec(pad)?.[1], q = (params.query || '').toLowerCase();
    const results = pad === '/search/person' ? [] : lijst.filter(f => f.title.toLowerCase().includes(q));
    const data = nr ? lijst.find(f => f.id === +nr) : { results, total_pages: 1 };
    return data ? { status: 200, at: Date.now(), data } : { status: 404, fout: 'tmdb' };
  };
  s.client.auth = { getSession: async () => ({ data: { session: { access_token: 'x' } } }) };
  globalThis.fetch = async (url, { body }) => {
    if (t.stuk) throw new TypeError('Failed to fetch'); const antwoorden = JSON.parse(body).verzoeken.map(een);
    return { ok: true, status: 200, json: async () => ({ antwoorden }) };
  };
  return t;
}
/** iOS sluit de app: het geheugen is leeg, en wat op het toestel staat blijft. */
export function herstart() { closeSheet(); V.vergeetVragen(); F.vergeetFilms(); L.vergeetBeheer(); return rust() }
/** Vóór elke test: een leeg toestel, Laurens ingelogd, in het Nederlands. Naar buiten gaat er niets. */
export function schoon() {
  if (navigator.onLine === false) internet(true); globalThis.fetch = async () => { throw new TypeError('Failed to fetch') };
  META.clear(); clearFailed(); _wis(); T.bad = false;
  mem.clear(); inlog('acc-a'); setSetting('taal', 'nl'); Object.assign(flags, { quizBeheer: true });
  const titels = ['Maanpost', 'De goudvis zwijgt', 'Kelder zeven', 'Nachtbus 88', 'De laatste koelkast', 'Mist'];
  titels.forEach((titel, i) => META.set(101 + i, { t: titel, ot: titel }));
  V.vergeetVragen(); F.vergeetFilms(); L.vergeetBeheer(); vergeetWie(); denk(10_000);
}
