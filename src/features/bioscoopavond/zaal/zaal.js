// De zaal op het scherm. Steeds kijkt hij wat er nu hoort te gebeuren (verloop.js), beweegt daar rustig naartoe, en tekent alleen als er iets verandert.
import { Beeldbouwer } from './beeldbouwer.js';
import { doekplek, leesbaar, opScherm, randen, schermvorm, stand, tussen } from './camera.js';
import { maakFilmlicht } from './filmlicht.js';
import { haalSet, setNaam } from './laden.js';
import { DUUR, LICHT, stoelplek } from './maten.js';
import { klem, meng, vloeiend, zacht } from './reken.js';
import { laadLetters, maakStrook, maakTekst, tekenNamen } from './tekst.js';
import { DICHT, verloop } from './verloop.js';
import { VRIENDEN } from './vrienden.js';

const REIS = { deur: 2.6, stoel: 3.6, film: 7 };   // zoveel seconden duurt het om daar te komen
const DONKER = 350;       // zo lang (ms) duurt het voor het beeld zwart is, als je tijdens de film binnenkomt of weggaat
const PIXELS = 6e6;       // meer beeldpunten hebben geen zin: zo scherp zijn de plaatjes niet
const FILMRITME = 30;     // tijdens de film verandert alleen het licht: dan hooguit om de zoveel ms een nieuw beeld. Dat scheelt je accu
const volgendBeeld = () => new Promise(klaar => requestAnimationFrame(klaar));

/** De plaatjes voor één schermvorm: bij de deur en op je stoel. Wat er al is, of onderweg is, wordt niet nog eens opgehaald. */
function maakKast(bouwer, vorm, bijLaden) {
  const sets = {}, onderweg = {}; let gesloten = false;
  return {
    vorm, sets, bouwer,
    haal: plek => onderweg[plek] ??= haalSet(setNaam(plek, vorm), bouwer, deel => bijLaden(plek, deel))
      .then(s => { if (gesloten) s.weg(); else sets[plek] = s }, e => { onderweg[plek] = null; throw e }),
    weg() { gesloten = true; Object.values(sets).forEach(s => s.weg()) }
  };
}

/**
 * vak = het element met daarin canvas, video, sluier (het zwarte vlak voor als het beeld even donker wordt) en namen (de kaartjes boven de hoofden).
 * menu = het menu links, dat wegschuift.
 * hoe() = hoe staat de avond ervoor? { fase, sinds, zit, na }, zie verloop.js. bijLaden(plek, deel) = hoeveel er binnen is.
 * Gooit een fout als deze browser de zaal niet kan tekenen.
 */
export function maakZaal({ vak, canvas, video, sluier, namen, menu, hoe, bijLaden }) {
  const rustig = matchMedia('(prefers-reduced-motion: reduce)'), filmlicht = maakFilmlicht(video), tekenStrook = maakStrook(), tekenTekst = maakTekst();
  const nu = { cam: null, set: 0, menu: 1, zaal: .3, voet: .5, tekst: 0, gordijn: DICHT }, muis = { x: 0, y: 0, ex: 0, ey: 0 };
  let B = null, kast = null, ladend = '', bestemming = 'deur', reis = null, bevroren = false, laatste = 0, getekend = [], opGordijn = ['', ''], menubreed = 0, breed = 0, hoog = 0, warm = null;

  const camera = plek => stand(kast.vorm, plek, breed / hoog), nuHoort = () => verloop({ ...hoe(), stil: rustig.matches });
  /** Alles meteen op zijn plek, zonder beweging. */
  function spring() {
    const v = nuHoort(), deur = v.plek === 'deur'; reis = null; bestemming = v.plek; getekend = [];
    Object.assign(nu, { cam: camera(v.plek), set: deur ? 0 : 1, menu: deur ? 1 : 0, zaal: v.zaal, voet: v.voet, tekst: v.tekst ? 1 : 0, gordijn: v.gordijn });
  }
  function vertrek(plek, duur = REIS[plek]) {
    bestemming = plek; reis = { van: { ...nu.cam }, naar: camera(plek), set: [nu.set, plek === 'deur' ? 0 : 1], menu: [nu.menu, plek === 'deur' ? 1 : 0], t: 0, duur };
  }
  /** Kom je tijdens de film binnen, of ga je dan weg, dan wordt het beeld even zwart: bij de deur zijn er alleen plaatjes met een dicht gordijn. */
  function doorHetDonker() {
    bevroren = true; sluier.classList.add('dicht');
    setTimeout(() => {
      bevroren = false; if (!kast) return;
      spring(); sluier.classList.remove('dicht');
      if (bestemming === 'film' && !rustig.matches) { nu.cam = camera('stoel'); vertrek('film', 5) }
    }, DONKER);
  }

  /* ---------- van moment naar moment ---------- */
  const richt = (o, k, doel, dt, tempo) => { o[k] += (doel - o[k]) * (1 - Math.exp(-dt * tempo)); if (Math.abs(doel - o[k]) < .0012) o[k] = doel };
  function stap(v, dt) {
    if (reis) {
      const { van, naar, set, menu: m, duur } = reis, u = klem((reis.t += dt) / duur), e = vloeiend(u);
      nu.cam = tussen(van, naar, e); nu.set = meng(...set, zacht((e - .3) / .45)); nu.menu = meng(...m, zacht(u / .45)); if (u === 1) reis = null;
    }
    const kijkRond = !rustig.matches && v.plek !== 'film'; richt(muis, 'ex', kijkRond ? muis.x : 0, dt, 2.2); richt(muis, 'ey', kijkRond ? muis.y : 0, dt, 2.2);
    richt(nu, 'zaal', v.zaal, dt, v.tempo); richt(nu, 'voet', v.voet, dt, v.tempo); richt(nu, 'tekst', v.tekst && !reis ? 1 : 0, dt, 2); nu.gordijn = v.gordijn;
  }
  function teken(v, dt) {
    const { cam, set, gordijn: g } = nu, { deur, stoel } = kast.sets, sets = !stoel || (deur && set <= 0) ? [deur] : !deur || set >= 1 ? [stoel] : [deur, stoel];
    const links = nu.menu * menubreed, kanten = sets.map(s => randen(cam, s.vak, breed, hoog, links)), beeld = kanten[1] ? kanten[0].map((k, i) => meng(k, kanten[1][i], zacht(set))) : kanten[0];
    const oog = [cam.oog[0] + muis.ex * .2, cam.oog[1] - muis.ey * .09, cam.oog[2]];
    const plaatjes = !stoel || opStoelen(stoel.vak);
    const licht = v.aftel !== null ? tekenStrook(v.aftel) : v.film ? filmlicht(dt) : null, open = g > -.7;
    const s = {
      oog, beeld, tussen: set, zaal: nu.zaal * LICHT.zaal, voet: nu.voet * LICHT.voet, doek: licht ? licht.sterk * zacht(g / DUUR * 1.5) * LICHT.doek : 0, kleur: licht?.kleur ?? [1, 1, 1],
      open, kier: 1 - klem((g + .7) / .6), film: v.film, aftel: v.aftel !== null, tekst: nu.tekst, namen: plaatjes, opGordijn: v.aftel !== null ? .9 * zacht((g + .7) / .8) : 0
    };
    if (stoel && stoel !== warm) { warm = stoel; repeteer(s, stoel) }
    const stempel = [...Object.values(s).flat(), g, nu.menu, v.aftel, ...sets]; if (stempel.every((w, i) => w === getekend[i])) return;   // er veranderde niets
    getekend = stempel; if (licht?.canvas) B.zetStrook(licht.canvas);
    B.schuif(g); B.teken({ ...LICHT, ...s, sets });
    menu.style.transform = `translateX(${(nu.menu - 1) * 100}%)`; menu.style.visibility = nu.menu ? '' : 'hidden';
    zetFilm(doekplek(oog, beeld, breed, hoog)); zetNamen(oog, beeld, !plaatjes && !reis && v.plek === 'stoel');
  }
  /** Een browser maakt iets pas echt klaar als je het voor het eerst tekent, en dan staat het beeld even stil. Daarom tekenen we je stoel, de aftelstrook
   *  en het gat voor de film al bij de deur. Je ziet er niets van: in dezelfde beurt komt het gewone beeld eroverheen. */
  function repeteer(s, set) {
    getekend = []; B.zetStrook(tekenStrook(0).canvas);
    for (const film of [false, true]) B.teken({ ...LICHT, ...s, sets: [set, set], open: true, doek: .1, film, aftel: !film });
  }
  /** De film ligt precies achter het gat, met een randje van 1 beeldpunt extra: anders zie je soms een lichte lijn. */
  function zetFilm([x, y, b, h]) { for (const [naam, w] of [['x', x - 1], ['y', y - 1], ['b', b + 2], ['h', h + 2]]) vak.style.setProperty('--film-' + naam, w.toFixed(1) + 'px') }
  /** Zijn de namen op de stoelen te lezen als je zit? */
  function opStoelen(plaatjesvak) { const cam = camera('stoel'); return leesbaar(VRIENDEN.map(v => v.plek), cam.oog, randen(cam, plaatjesvak, breed, hoog), breed, hoog) }
  /** Zo niet, dan staan ze boven de hoofden. */
  function zetNamen(oog, beeld, aan) {
    const els = [...namen.children]; if (!aan) return els.forEach(el => el.classList.remove('aan'));
    const rij = VRIENDEN.map(({ plek }, i) => {
      const p = stoelplek(...plek), [x, y] = opScherm([p.x, p.y + 1.36, p.z - .3], oog, beeld, breed, hoog); return { el: els[i], half: els[i].offsetWidth / 2, x, y };
    }).sort((a, b) => a.x - b.x);
    rij.forEach((n, i) => { const m = rij[i - 1], te = m ? m.half + n.half + 5 - (n.x - m.x) : 0; if (te > 0) { m.x -= te / 2; n.x += te / 2 } });   // buren schuiven net uit elkaar
    for (const { el, half, x, y } of rij) {
      const past = x > half + 4 && x < breed - half - 4 && y < hoog - 4; el.classList.toggle('aan', past);   // een naam die half buiten beeld valt, laten we weg
      if (past) el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }
  function rondje(ms) {
    requestAnimationFrame(rondje);
    if (!B || !kast || bevroren || document.fullscreenElement) { laatste = ms; getekend = []; return }   // in volledig scherm zie je alleen de film
    const v = nuHoort(), weg = (ms - laatste) / 1000; if (v.film && !reis && ms - laatste < FILMRITME) return;
    laatste = ms;
    if (weg > 1) spring();   // je was even weg (ander tabblad, laptop dicht): dan staat alles meteen goed
    else if (Math.abs(v.gordijn - nu.gordijn) > 1 || (bestemming === 'deur' && v.plek === 'film')) return doorHetDonker();   // het gordijn kan niet ineens open of dicht zijn
    else if (v.plek !== bestemming) { if (rustig.matches) spring(); else if (!reis || v.plek === 'deur') vertrek(v.plek) }
    const dt = Math.min(weg, .05); stap(v, dt); teken(v, weg);
  }

  /* ---------- klaarzetten ---------- */
  function maat() {
    if (!B || document.fullscreenElement) return;
    [breed, hoog, menubreed] = [vak.clientWidth, vak.clientHeight, menu.offsetWidth]; if (!breed || !hoog) return;
    const schaal = Math.min(devicePixelRatio || 1, 2, Math.sqrt(PIXELS / (breed * hoog))), b = Math.round(breed * schaal), h = Math.round(hoog * schaal);
    B.maat(b, h, b * h < PIXELS / 2 && schaal < 1.6); getekend = []; if (!kast) return;
    const vorm = schermvorm(breed, hoog); if (vorm !== kast.vorm && vorm !== ladend) laad().catch(() => {});   // je draaide je tablet: tot de andere plaatjes er zijn, blijven deze staan
    reis = null; nu.cam = camera(bestemming); nu.set = bestemming === 'deur' ? 0 : 1; nu.menu = 1 - nu.set;
  }
  /** Haalt op wat je nu ziet, en daarna alvast de rest. Klaar zodra er iets te zien is. */
  async function laad() {
    const nieuw = maakKast(B, ladend = schermvorm(breed, hoog), bijLaden), [eerst, dan] = bestemming === 'deur' ? ['deur', 'stoel'] : ['stoel', 'deur'];
    try { await Promise.all([nieuw.haal(eerst), laadLetters()]) } finally { ladend = '' }
    if (nieuw.bouwer !== B || nieuw.vorm !== schermvorm(breed, hoog)) { nieuw.weg(); return laad() }   // intussen gedraaid, of het beeld was gewist
    if (!B.namen) { B.zetNamen(VRIENDEN, tekenNamen(VRIENDEN)); B.zetTekst(tekenTekst(...opGordijn)) }
    kast?.weg(); kast = nieuw; spring(); nieuw.haal(dan).catch(() => {});
  }
  /** Klaar als je kunt gaan zitten: de plaatjes zijn er, en ze zijn al een keer getekend (repeteer). */
  async function stoelKlaar() { while (!kast.sets.stoel) await kast.haal('stoel'); await volgendBeeld(); await volgendBeeld() }
  function zetTekst(...regels) {
    if (regels.join('|') === opGordijn.join('|')) return;
    opGordijn = regels; getekend = []; if (B?.namen) B.zetTekst(tekenTekst(...regels));
  }
  function begin() { B = new Beeldbouwer(canvas); maat() }

  begin();
  // Een browser wist het beeld soms, bijvoorbeeld als de tablet weinig geheugen heeft. Dan bouwen we het opnieuw op
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); B = kast = null });
  canvas.addEventListener('webglcontextrestored', () => { begin(); laad().catch(() => {}) });
  new ResizeObserver(maat).observe(vak);
  vak.addEventListener('fullscreenchange', maat);   // draaide je je tablet in volledig scherm, dan is het venster daarna anders
  vak.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') { muis.x = e.clientX / breed * 2 - 1; muis.y = e.clientY / hoog * 2 - 1 } });
  vak.addEventListener('pointerleave', () => { muis.x = muis.y = 0 });
  requestAnimationFrame(rondje);
  return { laad, stoelKlaar, zetTekst };
}
