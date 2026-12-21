// Mascotte: de motor. tick() mengt de stemmingen, legt de actie erover en laat armpjes en beentjes veren;
// Poppetje is één poppetje in een element; één klok (requestAnimationFrame) tekent ze allemaal.
// Alleen poppetjes in beeld worden getekend; is er niemand in beeld (of staat de app op de achtergrond), dan staat de klok stil.
import { $, $$, clamp, lerp, minder } from './hulp.js';
import { bouwRig, teken } from './rig.js';
import { fxTick, traan } from './deeltjes.js';
import { REST, VEER, GLAD, STATEN, ACTIES, sample } from './bewegingen.js';
import { FIGUREN } from './figuren/index.js';
import { opVoorgrond, opAchtergrond } from '../../core/levensloop.js';
import { werk } from '../../core/meting/index.js';

/** Het maatje dat de gebruiker koos (index.js zet het via kiesFiguur). */
export const keuze = { figuur: 'klapper' };

function tick(it, t, dt) {
  const kalm = minder();
  // 1. stemmingen lopen vloeiend in elkaar over
  const kk = 1 - Math.exp(-dt * 4);
  for (const s in STATEN) it.w[s] += ((s === it.staat ? 1 : 0) - it.w[s]) * kk;
  // 2. basis = gemengde pose van de stemmingen
  if (t > it.knipper) { it.knipT = t; it.knipper = t + (Math.random() < .2 ? .3 : 2.5 + Math.random() * 3.5) }
  if (it.wijs && t < it.wijs.tot) { it.kijk.x = it.wijs.x; it.kijk.y = it.wijs.y }
  else if (t > it.volgendKijk && !kalm) { const nul = Math.random() < .35; it.kijk.x = nul ? 0 : Math.random() * 1.3 - .65; it.kijk.y = nul ? 0 : Math.random() * .8 - .45; it.volgendKijk = t + 1.8 + Math.random() * 2.8 }
  const b = {};
  for (const k in REST) b[k] = 0;
  let knip = 0;
  for (const s in STATEN) {
    const w = it.w[s], S = STATEN[s]; if (w < 1e-4) continue;
    for (const k in REST) b[k] += w * (S.pose[k] ?? REST[k]);
    if (S.kijkt) { b.lx += w * (it.kijk.x - (S.pose.lx ?? 0)); b.ly += w * (it.kijk.y - (S.pose.ly ?? 0)) }
    knip += w * S.knipper;
  }
  for (const s in STATEN) if (it.w[s] > .01) STATEN[s].loop(it, t, it.w[s], b);
  const bt = (t - it.knipT) / .16; b.blink = (bt >= 0 && bt < 1 ? Math.sin(bt * Math.PI) : 0) * knip;
  // 3. actie eroverheen (begint waar hij is, eindigt in zijn stemming)
  const doel = { ...b };
  if (it.act) {
    const A = it.act, at = t - it.t0, wa = clamp(at / .08, 0, 1) * clamp((A.dur - at) / .2, 0, 1);
    for (const k in A.tr) { if (kalm && (k === 'y' || k === 'rot' || k === 'legL' || k === 'legR' || k === 'sx' || k === 'sy')) continue; doel[k] = lerp(b[k], sample(A.tr[k], at, it.begin[k], b[k]), wa) }
    while (it.ev.length && it.ev[0][0] <= at) it.ev.shift()[1](it, t);
    if (at >= A.dur) { it.act = null; const klaar = it.klaar; it.klaar = null; klaar?.() }
  }
  while (it.later.length && it.later[0][0] <= t) it.later.shift()[1](it, t);
  // 4. veren en gladmaken
  const kg = 1 - Math.exp(-dt * 13);
  for (const k in doel) {
    if (VEER.includes(k)) { const v = it.vel[k] || 0, x = it.p[k]; const acc = 240 * (doel[k] - x) - 19 * v; it.vel[k] = v + acc * dt; it.p[k] = x + it.vel[k] * dt }
    else if (GLAD.includes(k)) it.p[k] += (doel[k] - it.p[k]) * kg;
    else it.p[k] = doel[k];
  }
  // draaiende onderdelen (spoel): draaien als hij blij is of praat
  if (it.F.teken) it.spin = (it.spin || 0) + (kalm ? 0 : dt * (320 * it.p.happy + 7 * Math.max(0, -it.p.lid)));
  teken(it); fxTick(it, dt);
}

/* ---------------- één poppetje ---------------- */
export const alle = new Set();
let lopend = false, pauze = false;
const zicht = new IntersectionObserver(es => {
  for (const e of es) {
    const p = e.target._mascotte; if (!p) continue;
    const was = p.zichtbaar; p.zichtbaar = e.isIntersecting;
    if (p.zichtbaar && !was) { // net in beeld: verlopen klokjes opnieuw plannen, anders knipperen ze allemaal tegelijk
      const t = performance.now() / 1000;
      if (p.knipper < t) p.knipper = t + .6 + Math.random() * 2.4;
      if (p.volgendKijk < t) p.volgendKijk = t + .5 + Math.random() * 2;
      if (p.trek < t) p.trek = t + 3 + Math.random() * 5;
    }
    if (p.gok && p.zichtbaar) { // begon verborgen: nu pas weten we hoe groot hij is
      p.gok = false;
      const px = e.boundingClientRect.width, { o } = p;
      if ((o.klein ?? px < 64) !== p.klein || (!p.F.vb[o.kader] && (px < 64 ? 'klein' : 'strak') !== p.kader)) {
        const staat = p.staat; p.stop(); new Poppetje(p.houder, { ...o, staat, actie: null });
      }
    }
  }
  wek();
}, { rootMargin: '80px' });

export class Poppetje {
  constructor(houder, o) {
    const px = houder.clientWidth || 96;
    this.o = o; this.gok = !houder.clientWidth; // verborgen (maat 0): opnieuw meten zodra hij in beeld komt
    this.F = FIGUREN[o.figuur] || FIGUREN[keuze.figuur];
    this.klein = o.klein ?? px < 64;
    this.kader = this.F.vb[o.kader] ? o.kader : px < 64 ? 'klein' : 'strak';
    houder.innerHTML = bouwRig(this.F, this.klein, this.kader, o.label);
    const svg = houder.firstElementChild;
    this.n = {
      lijf: $('.lijf', svg), schaduw: $('.schaduw', svg), klep: $('.klep', svg), fx: $('.fx', svg),
      armen: $$('.arm', svg).map(g => ({ u: $('.u', g), i: $('.i', g), hand: $('.hand', g) })),
      benen: $$('.been', svg).map(g => ({ u: $('.u', g), i: $('.i', g), schoen: $('.schoen', g) })),
      oog: $$('.oog', svg).map(o => ({ open: $('.open', o), kijk: $('.kijk', o), blij: $('.blij', o), lid: $('.ooglid', o), lijn: $('.ooglijn', o) })),
      mondrand: $('.mondrand', svg), mond: $('.mond', svg), mondclip: $('.mondclip', svg), tong: $('.tong', svg)
    };
    this.n.fig = this.F.knopen ? this.F.knopen(svg) : null;
    this.svg = svg; this.houder = houder; this.start = STATEN[o.staat] ? o.staat : 'rust';
    this.reset(this.start);
    houder._mascotte = this; this.zichtbaar = false; alle.add(this); zicht.observe(houder);
    if (o.volg) this.volg();
    teken(this);
    if (o.actie) this.speel(o.actie);
  }
  reset(staat) {
    const t = performance.now() / 1000;
    for (const q of this.fx || []) q.el.remove();
    this.klaar?.();
    Object.assign(this, { staat, w: Object.fromEntries(Object.keys(STATEN).map(s => [s, s === staat ? 1 : 0])), p: { ...REST, ...STATEN[staat].pose }, vel: {}, act: null, actNaam: null, klaar: null, ev: [], later: [], begin: {}, t0: 0,
      fase: Math.random() * 6, knipper: t + 1 + Math.random() * 2, knipT: -9, kijk: { x: 0, y: 0 }, volgendKijk: t + 1, wijs: null, trek: t + 4 + Math.random() * 5, trekT: -9, fx: [], bel: t + .4, belNr: 0, zzz: t + .6 });
  }
  /** Stemming die blijft: rust, denken, slapen, verdrietig. (Of zet data-mascotte op het element.) */
  zet(staat) {
    if (!STATEN[staat] || staat === this.staat) return;
    const oud = this.staat; this.staat = staat;
    const t = performance.now() / 1000;
    this.later = this.later.filter(x => x[2] !== 'traan');
    if (staat === 'slapen') this.speel('gaap');
    else if (oud === 'slapen') this.speel('wakker');
    if (staat === 'verdrietig') this.later.push([t + .9, it => it.staat === 'verdrietig' && traan(it), 'traan']);
    if (staat === 'denken') { this.bel = t + .5; this.belNr = 0 }
    if (staat === 'slapen') this.zzz = t + 1.9;
    wek();
  }
  /** Actie die één keer speelt: hallo, klap, juich. De Promise is klaar als hij terug is in zijn stemming. */
  speel(naam) {
    const A = ACTIES[naam]; if (!A) return Promise.resolve();
    const vorige = this.klaar;
    this.act = A; this.actNaam = naam; this.ev = [...A.ev].sort((x, y) => x[0] - y[0]); this.begin = { ...this.p }; this.t0 = performance.now() / 1000;
    let klaar; const p = new Promise(r => { klaar = r }); this.klaar = klaar;
    vorige?.(); wek();
    // buiten beeld tikt hij niet: dan is de Promise toch klaar na de duur van de actie (await blijft nooit hangen)
    setTimeout(() => { if (this.klaar === klaar) { this.act = null; this.klaar = null; klaar() } }, A.dur * 1000 + 300);
    return p;
  }
  /** Kijkt naar de vinger of muis boven het element. */
  volg() {
    const [vx, vy, vw] = this.F.vb[this.kader];
    const wijs = e => {
      const r = this.svg.getBoundingClientRect(), x = vx + (e.clientX - r.left) / r.width * vw, y = vy + (e.clientY - r.top) / r.height * vw;
      this.wijs = { x: clamp((x - 120) / 80, -1, 1), y: clamp((y - this.F.ogen[0][1]) / 80, -1, 1), tot: performance.now() / 1000 + 1.4 };
    };
    this.ac = new AbortController(); const sig = { signal: this.ac.signal };
    this.houder.addEventListener('pointermove', wijs, sig);
    this.houder.addEventListener('pointerdown', wijs, sig);
    this.houder.addEventListener('pointerleave', () => { this.wijs = null }, sig);
  }
  /** Opruimen (gebeurt vanzelf als het element uit het scherm verdwijnt). */
  stop() {
    zicht.unobserve(this.houder); alle.delete(this); this.ac?.abort();
    for (const q of this.fx) q.el.remove(); this.fx = [];
    this.klaar?.(); this.klaar = null;
    if (this.houder._mascotte === this) delete this.houder._mascotte;
  }
}

/* ---------------- één klok voor allemaal ----------------
   60× per seconde als er iets gebeurt (actie, overgang, deeltjes, vinger), anders 30× (ademen is langzaam). */
const VAKER = 1 / 60, RUSTIG = 1 / 30;
const druk = m => m.act || m.fx.length || Object.values(m.w).some(w => w > .002 && w < .998) || (m.wijs && performance.now() / 1000 < m.wijs.tot);
export function wek() { if (!lopend && !pauze) { lopend = true; requestAnimationFrame(klok) } }
function klok(ms) {
  const t = ms / 1000, klaar = werk('maatje'); let iemand = false;   // werk: opstartmeting
  if (!pauze) for (const m of alle) {
    if (!m.houder.isConnected) { m.stop(); continue }
    if (!m.zichtbaar) continue;
    iemand = true;
    const stap = druk(m) ? VAKER : RUSTIG;
    if (t - (m.laatst || 0) < stap - .004) continue;
    const dt = Math.min(.05, t - (m.laatst || t - stap)); m.laatst = t;
    tick(m, t, dt);
  }
  klaar();
  if (iemand && !pauze) requestAnimationFrame(klok); else lopend = false;
}
// app op de achtergrond: klok helemaal stil (iOS pauzeert rAF meestal al, dit is de zekerheid)
opAchtergrond(() => { pauze = true });
opVoorgrond(() => { pauze = false; wek() });
