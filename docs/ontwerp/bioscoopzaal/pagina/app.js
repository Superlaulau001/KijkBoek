// De proef: welke zaal, hoe laat het is, en wat er dan gebeurt (camera, licht, gordijn, film).
import { Beeldbouwer, DUUR, stoelplek } from './beeldbouwer.js';
import { doek, tekst, laadFilm, tekenFilm, tekenTekst, tekenNamen } from './film.js';
import { ZALEN, VRIENDEN } from './zalen.js';

const $ = id => document.getElementById(id), vak = $('zaal'), rustig = matchMedia('(prefers-reduced-motion: reduce)');
const klem = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), zacht = x => { x = klem(x); return x * x * (3 - 2 * x) }, meng = (a, b, t) => a + (b - a) * t;
const ZITTEN = 3.6;   // seconden van de deur naar je stoel

/* ---------- waar je staat en wat je ziet ---------- */
// oog = plek van je ogen, b = hoe breed het beeld is op het vlak van het doek (staand: op een telefoon en op een tablet), h = minstens zo hoog, m = hoogte van het midden, op = hoeveel daarvan boven m
const STAND = {
  breed: { achter: { oog: [0, 3.3, 12.6], b: 24.4, h: 13, m: 4.2, op: .5 }, zit: { oog: [0, 2.72, 10.35], b: 21, h: 12.2, m: 3.12, op: .5 }, film: { oog: [0, 2.74, 9.7], b: 14.8, h: 8.8, m: 3.3, op: .5 }, groot: { oog: [0, 3.3, 8.7], b: 8, h: 4.5, m: 3.42, op: .5 } },
  hoog: { achter: { oog: [0, 3.9, 13.6], b: [15.6, 19.4], h: 0, m: 4.9, op: .42 }, zit: { oog: [0, 3.42, 11.55], b: [14.4, 17.6], h: 0, m: 4.6, op: .4 }, film: { oog: [0, 3.42, 11.1], b: [9.4, 12.6], h: 0, m: 3.9, op: .38 }, groot: { oog: [0, 3.42, 9.4], b: 8, h: 0, m: 3.42, op: .5 } }
};
const vorm = () => vak.clientWidth / vak.clientHeight < 1.25 ? 'hoog' : 'breed', setnaam = soort => soort + (vorm() === 'hoog' ? 'hoog' : '');
const VAK = { breed: { achter: [-12.7, 12.7, 11.7, -3.4], zit: [-11.6, 11.6, 9.75, -3.3] }, hoog: { achter: [-11, 11, 18.4, -11.2], zit: [-10.4, 10.4, 17, -11.2] } };
/** Van een stand naar de randen van het beeld, zo dat we nooit buiten het berekende stuk kijken. */
function randen(c, set) {
  const a = vak.clientWidth / vak.clientHeight, V = VAK[vorm()][set]; let hh = Math.max(c.b / 2 / a, c.h / 2); hh = Math.min(hh, (V[1] - V[0]) / 2 / a * .985, (V[2] - V[3]) / 2 * .985); let boven = c.m + 2 * hh * c.op; boven = Math.min(boven, V[2]); if (boven - 2 * hh < V[3]) boven = V[3] + 2 * hh; return [-hh * a, hh * a, boven, boven - 2 * hh];
}

/* ---------- laden ---------- */
const kast = new Map(); let bezig = 0, B;
/** Haal alle plaatjes van één zaal en kijkstand op. Meldt hoeveel er binnen is. */
function haalSet(zaal, set, meld) {
  const sleutel = zaal + '-' + set; let o = kast.get(sleutel); if (o) { kast.delete(sleutel); kast.set(sleutel, o); if (meld) o.meld.push(meld); return o.klaar }
  o = { meld: meld ? [meld] : [], tex: [] }; kast.set(sleutel, o);
  o.klaar = (async () => {
    const S = await (await fetch(`./zalen/${sleutel}.json`)).json(), alles = Object.values(S.maat).reduce((a, b) => a + b, 0); let binnen = 0;
    await Promise.all(Object.values(S.lagen).flatMap(L => Object.entries(L.beelden).map(async ([k, f]) => {
      const r = await fetch('./zalen/' + f); if (!r.ok) throw new Error(f); const blob = await r.blob(); let bron; try { bron = await createImageBitmap(blob, { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' }) } catch { bron = new Image(); bron.src = URL.createObjectURL(blob); await bron.decode() }
      binnen += S.maat[f]; o.meld.forEach(m => m(binnen / alles)); L.beelden[k] = { t: B.plaatje(bron) }; o.tex.push(L.beelden[k].t); bron.close?.();
    }))); return S;
  })(); o.klaar.catch(() => kast.delete(sleutel)); return o.klaar;
}
/** Bewaar alleen de zalen die je net zag: op een telefoon één, op een computer drie. */
function ruimOp(zaal) { const max = Math.min(screen.width, screen.height) < 700 ? 1 : 3, zalen = [...new Set([...kast.keys()].reverse().map(k => k.split('-')[0]))]; const houd = new Set([zaal, ...zalen.filter(z => z !== zaal).slice(0, max - 1)]); for (const [k, o] of kast) if (!houd.has(k.split('-')[0])) { kast.delete(k); o.klaar.then(() => o.tex.forEach(t => B.weg(t)), () => {}) } }

/* ---------- toestand ---------- */
const s = { zaal: 0, fase: 'open', zit: false, sinds: 0, groot: false, over: 900, wissel: false }, nu = { cam: null, zaal: 1, voet: 1, tekst: 0, doel: 'achter', set: 0, splits: 0 };
let achterset, zitset, oudset, reis = null, laatste = 0, klok = 0, rustklok = 0, muis = { x: 0, y: 0, ex: 0, ey: 0 }, vorigeSec = -1, keer = 0;
const Z = () => ZALEN[s.zaal], camDoel = () => !s.zit ? 'achter' : s.groot ? 'groot' : s.fase === 'film' ? 'film' : 'zit', stand = n => { const S = { ...STAND[vorm()][n], ...(n === 'film' && vorm() === 'breed' ? Z().film : null), soort: n === 'achter' ? 'achter' : 'zit' }; if (S.b.length) S.b = meng(S.b[0], S.b[1], klem((vak.clientWidth / vak.clientHeight - .53) / .3)); return S };

async function zetZaal(i) {
  const mijn = ++keer; s.zaal = i; vak.dataset.zaal = Z().id; s.wissel = false; nu.splits = 0; $('mis').hidden = true; $('laad').hidden = false; $('laad').style.setProperty('--deel', 0); let a = 0, b = 0; const meld = () => $('laad').style.setProperty('--deel', (s.zit ? b : a * .8 + b * .2).toFixed(3));
  const pa = haalSet(Z().id, setnaam('achter'), d => { a = d; meld() }), pz = haalSet(Z().id, setnaam('zit'), d => { b = d; meld() }); let A, C;
  try { if (s.zit) { C = await pz; A = await pa } else { A = await pa } } catch (e) { if (mijn === keer) mis('De zaal kon niet worden geladen. Controleer je internet en kies de zaal opnieuw.'); return }
  if (mijn !== keer) return; achterset = A; zitset = C ?? null; if (C) ruimOp(Z().id); else pz.then(x => { if (mijn === keer) { zitset = x; ruimOp(Z().id) } }, () => {}); oudset = null; reis = null; nu.cam = stand(camDoel()); nu.set = s.zit ? 1 : 0; $('laad').hidden = true; $('mis').hidden = true; toon();
}
function vaar(doel, duur) {
  const naar = stand(doel); if (rustig.matches || !duur) { reis = null; nu.cam = naar; nu.set = naar.soort === 'zit' ? 1 : 0; return }
  reis = { van: { ...nu.cam }, naar, t: 0, duur }; nu.doel = doel;
}
async function wachtOpStoel() { if (zitset) return true; const mijn = keer; $('laad').hidden = false; try { zitset = await haalSet(Z().id, setnaam('zit'), d => $('laad').style.setProperty('--deel', d.toFixed(3))) } catch { mis('De zaal kon niet worden geladen. Controleer je internet en kies de zaal opnieuw.'); return false } $('laad').hidden = true; return mijn === keer }
async function kies(fase) {
  if (fase === 'film' && !await wachtOpStoel()) return; s.fase = fase; s.groot = false; s.wissel = false;
  if (fase === 'film') { const al = s.zit; s.zit = true; s.sinds = rustig.matches ? 60 : al ? 0 : -2; vaar('film', al ? 7 : 5.5) } else { s.zit = false; s.over = 900; vaar('achter', 0) } toon();
}
async function neemPlaats() { $('neem').disabled = true; const ok = await wachtOpStoel(); $('neem').disabled = false; if (!ok) return; s.zit = true; s.over = 900; vaar('zit', ZITTEN); toon(); $('sta').focus({ preventScroll: true }) }
function toon() {
  document.querySelectorAll('[data-zaal-knop]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.zaalKnop === s.zaal))); document.querySelectorAll('[data-fase]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.fase === s.fase)));
  $('balie').classList.toggle('weg', s.zit); $('balie').inert = s.zit; $('neem').hidden = s.fase === 'dicht'; $('hoek').hidden = !s.zit; $('groot').hidden = s.fase !== 'film'; $('groot').textContent = s.groot ? 'Zaal tonen' : 'Film groot'; $('hoekboven').hidden = !(Z().eerst && s.zit && s.fase === 'open'); $('wissel').setAttribute('aria-pressed', String(s.wissel)); $('wissel').textContent = s.wissel ? 'Klaar met vergelijken' : 'Vergelijk met eerst'; $('schuif').hidden = !s.wissel;
  $('tijd').textContent = s.fase === 'dicht' ? 'De zaal gaat open om 20.15.' : 'De zaal is open. Nog 15 minuten.'; $('lees').textContent = !s.zit ? '' : s.fase === 'film' ? 'Het licht dimt, de gordijnen gaan open en de film begint.' : 'Je zit. De film begint over 15 minuten.'; wakker();
}
function mis(t) { $('laad').hidden = true; $('mis').textContent = t; $('mis').hidden = false }
function wakker() { vak.classList.remove('stil'); clearTimeout(rustklok); rustklok = setTimeout(() => { if (s.fase === 'film' && s.zit) vak.classList.add('stil') }, 3500) }

/* ---------- van moment naar moment ---------- */
const richt = (o, k, doel, dt, tempo) => { o[k] += (doel - o[k]) * (1 - Math.exp(-dt * tempo)); if (Math.abs(doel - o[k]) < .0012) o[k] = doel };
function stap(dt) {
  klok += dt; const inFilm = s.fase === 'film' && s.zit;
  if (reis) { reis.t += dt; const u = klem(reis.t / reis.duur), e = u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2, { van, naar } = reis; for (const k of ['b', 'h', 'm', 'op']) nu.cam[k] = meng(van[k], naar[k], e); nu.cam.oog = van.oog.map((v, i) => meng(v, naar.oog[i], e)); if (van.soort !== naar.soort) { const f = zacht((e - .3) / .45); nu.set = naar.soort === 'zit' ? f : 1 - f } if (u === 1) { nu.cam.soort = naar.soort; reis = null } }
  const loop = !rustig.matches && !s.wissel && !(inFilm && s.sinds > 1); richt(muis, 'ex', loop ? muis.x : 0, dt, 2.2); richt(muis, 'ey', loop ? muis.y : 0, dt, 2.2);
  if (s.zit && !inFilm) { s.over = Math.max(0, s.over - dt); const sec = Math.ceil(s.over); if (sec !== vorigeSec) { tekenTekst(vorigeSec = sec); B.zetTekst(tekst) } } if (inFilm) s.sinds += dt;
  const g = inFilm ? s.sinds - 2.4 : -1;   // eerst dimt het licht, dan pas gaat het gordijn open
  richt(nu, 'tekst', s.zit && !inFilm && !reis && !s.wissel ? 1 : 0, dt, inFilm ? 2.2 : 1.6); const L = Z().licht; richt(nu, 'zaal', s.fase === 'dicht' ? .3 : inFilm ? g > 1 ? L.film ?? .012 : .34 : 1, dt, inFilm ? 1 : 2.5); richt(nu, 'voet', s.fase === 'dicht' ? .5 : inFilm ? g > 2.5 ? 0 : 1.15 : 1, dt, inFilm ? .9 : 2.5);
  nu.film = inFilm && g > -.7 ? tekenFilm(g + .7) : null; if (nu.film) B.zet(B.film, doek); nu.g = g; B.schuif(inFilm ? klem(g, -1, DUUR + 5) : -1);
}
function teken() {
  const L = Z().licht, open = klem(nu.g / DUUR), f = nu.film, soort = nu.set > .5 ? 'zit' : 'achter', c = nu.cam, sets = !zitset || nu.set <= 0 ? [achterset ?? zitset] : nu.set >= 1 || !achterset ? [zitset] : [achterset, zitset]; if (!sets[0]) return;
  const oog = [c.oog[0] + muis.ex * .2, c.oog[1] - muis.ey * .09, c.oog[2]], beeld = randen(c, soort); if (sets.length === 2) { const a = randen(c, 'achter'), b = randen(c, 'zit'), t = zacht(nu.set); beeld.forEach((_, i) => beeld[i] = meng(a[i], b[i], t)) }
  const kleur = f ? f.kleur : [1, 1, 1]; if (s.wissel && !oudset) laadOud();
  B.teken({ sets, tussen: nu.set, oog, beeld, zaal: nu.zaal * L.zaal, voet: nu.voet * L.voet, doek: f ? f.sterk * zacht(open * 1.5) * L.doek : 0, strook: 1 - klem((nu.g + .7) / .6), klok: rustig.matches ? 0 : klok, nacht: L.nacht && nu.zaal < 1 ? L.nacht.map(v => v * (1 - nu.zaal)) : null, sterren: L.sterren ? meng(L.sterren[0], L.sterren[1], 1 - Math.min(1, nu.zaal)) : 0, film: kleur, filmaan: f ? 1 : 0, opGordijn: f ? .9 * zacht((nu.g + .7) / .8) : 0, tekst: nu.tekst, belichting: L.belichting, tint: L.tint, plooien: L.plooien, waas: L.waas, rand: s.groot ? 0 : .34, open: nu.g > -.7, rijen: s.groot && !reis ? 0 : 1, splits: s.wissel && oudset ? nu.splits : 0, oud: oudset, stip: rustig.matches ? 0 : klok % 7 });
  // op een klein scherm zijn de naamplaatjes te klein of buiten beeld: dan staan de namen boven de hoofden
  const klein = vorm() === 'hoog' || vak.clientHeight < 460, aan = klein && s.zit && !reis && s.fase !== 'film', rij = VRIENDEN.map(n => {
    const p = stoelplek(...n.plek), k = oog[2] / (oog[2] - p.z + .3), X = oog[0] + (p.x - oog[0]) * k, Y = oog[1] + (p.y + 1.36 - oog[1]) * k;
    return { n, half: n.half ??= n.el.offsetWidth / 2, x: (X - beeld[0]) / (beeld[1] - beeld[0]) * vak.clientWidth, y: (beeld[2] - Y) / (beeld[2] - beeld[3]) * vak.clientHeight };
  }).sort((a, b) => a.x - b.x);
  rij.forEach((b, i) => { const a = rij[i - 1], te = a ? a.half + b.half + 5 - (b.x - a.x) : 0; if (te > 0) { a.x -= te / 2; b.x += te / 2 } });   // namen van buren schuiven net uit elkaar
  for (const { n, half, x, y } of rij) {
    const past = aan && x > half + 4 && x < vak.clientWidth - half - 4 && y < vak.clientHeight - 4; n.el.style.opacity = past ? 1 : 0; if (past) n.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;   // een naam die half buiten beeld valt, laten we weg
  }
}
const oudkast = new Map();
/** Het stilstaande beeld van het eerste ontwerp, voor de vergelijking. */
function laadOud() {
  const naam = `${Z().eerst}-${setnaam('zit')}`, S = VAK[vorm()].zit, mijn = keer;
  if (!oudkast.has(naam)) oudkast.set(naam, (async () => { const i = new Image(); i.src = `./zalen/${naam}.webp`; await i.decode(); return { t: B.plaatje(i), vak: S } })().catch(() => { oudkast.delete(naam); if (mijn === keer && s.wissel) { s.wissel = false; toon() } }));
  oudkast.get(naam).then(o => { if (o && mijn === keer) oudset = o });
}
function rondje(ms) { const dt = Math.min(.05, (ms - laatste) / 1000 || 0); laatste = ms; if (nu.cam && $('laad').hidden) { stap(dt); teken() } requestAnimationFrame(rondje) }
let vorigeVorm; function maat() { const dpr = Math.min(devicePixelRatio || 1, 2), b = Math.round(vak.clientWidth * dpr), h = Math.round(vak.clientHeight * dpr); if (!b || !h) return; B.maat(b, h, dpr < 1.6); const v = vorm(); if (vorigeVorm && v !== vorigeVorm) { vorigeVorm = v; zetZaal(s.zaal); return } vorigeVorm = v; if (nu.cam) { reis = null; nu.cam = stand(camDoel()); nu.set = nu.cam.soort === 'zit' ? 1 : 0 } }
function schuif(v) { nu.splits = klem(v); $('schuif').style.setProperty('--x', nu.splits * 100 + '%'); $('schuifknop').value = Math.round(nu.splits * 100) }

/** Zet het tekenprogramma klaar. Kan ook opnieuw: een telefoon wist het beeld soms als de pagina lang op de achtergrond stond. */
function bouw() { B = new Beeldbouwer($('beeld')); vorigeSec = -1 }
function herstel() { kast.clear(); oudkast.clear(); achterset = zitset = oudset = null; bouw(); B.zetNamen(VRIENDEN, tekenNamen(VRIENDEN)); maat(); zetZaal(s.zaal) }

async function begin() {
  try { bouw() } catch (e) { console.error(e); mis('Deze browser kan de zaal niet tekenen. Probeer het in Safari, Chrome of Edge.'); return }
  $('beeld').addEventListener('webglcontextlost', e => e.preventDefault()); $('beeld').addEventListener('webglcontextrestored', herstel);
  await Promise.all([laadFilm(), ...[600, 500].map(w => document.fonts.load(`${w} 40px Jost`).catch(() => {}))]); B.zetNamen(VRIENDEN, tekenNamen(VRIENDEN)); for (const n of VRIENDEN) { n.el = Object.assign(document.createElement('span'), { className: 'naam', textContent: n.naam }); vak.append(n.el) }
  maat(); new ResizeObserver(maat).observe(vak); const uitHash = () => { const i = ZALEN.findIndex(z => z.id === location.hash.slice(1)); return i < 0 ? 0 : i };
  $('keuze').onclick = e => { const b = e.target.closest('[data-zaal-knop]'); if (b && (+b.dataset.zaalKnop !== s.zaal || !$('mis').hidden)) { history.replaceState(null, '', '#' + ZALEN[+b.dataset.zaalKnop].id); zetZaal(+b.dataset.zaalKnop) } }; addEventListener('hashchange', () => { if (uitHash() !== s.zaal) zetZaal(uitHash()) });
  $('klok').onclick = e => { const b = e.target.closest('[data-fase]'); if (b) kies(b.dataset.fase) }; $('neem').onclick = neemPlaats; $('sta').onclick = () => { kies('open'); $('neem').focus({ preventScroll: true }) }; $('groot').onclick = () => { s.groot = !s.groot; vaar(camDoel(), 1.6); toon() };
  $('wissel').onclick = () => { s.wissel = !s.wissel; schuif(s.wissel ? .5 : 0); toon(); if (s.wissel) $('schuifknop').focus({ preventScroll: true }) }; $('schuifknop').oninput = e => schuif(e.target.value / 100);
  vak.addEventListener('pointermove', e => { wakker(); const q = vak.getBoundingClientRect(); if (s.wissel && (e.buttons || e.pointerType === 'touch') && !e.target.closest('.hoek')) schuif((e.clientX - q.left) / q.width); if (e.pointerType === 'touch') return; muis.x = (e.clientX - q.left) / q.width * 2 - 1; muis.y = (e.clientY - q.top) / q.height * 2 - 1 });
  vak.addEventListener('pointerdown', e => { wakker(); if (s.wissel && !e.target.closest('.hoek')) { const q = vak.getBoundingClientRect(); schuif((e.clientX - q.left) / q.width) } }); vak.addEventListener('pointerleave', () => { muis.x = muis.y = 0 });
  await zetZaal(uitHash()); requestAnimationFrame(rondje); window.proef = { ZALEN, s, nu, kast, oud: () => !!oudset, stap, teken, kies, neemPlaats, zetZaal };
}
begin();
