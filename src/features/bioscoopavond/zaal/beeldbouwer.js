// Tekent de zaal. De zaal zelf is vooraf berekend (licht, stof, haar) en zit in plaatjes. Hier komen die in de diepte achter elkaar te staan, en komt erbij
// wat beweegt: het gordijn, het licht, de tekst op het gordijn en de aftelstrook. De film zit er niet in: die speelt in een gewone <video> achter dit
// canvas, en je kijkt ernaar door een gat op de plek van het doek. Zo blijven ondertitels, AirPlay en volledig scherm gewoon werken.
import { bocht, DOEK, DUUR, GORDIJN, HELLING, RIJEN, TEKSTVLAK, ZAAL, rij, stoelplek, vloer } from './maten.js';
import { Doek } from './gordijn.js';
import { DICHT } from './verloop.js';
import { GAT, LAAG, NAAM, PLEK, SLOT, STOF, STROOKBEELD, VLAK } from './shaders.js';
import { leegPlaatje, maakProgramma, maakVorm, tekenVorm, vierhoeken, vulPlaatje, zetWaarden } from './webgl.js';

const BREED = 300, HOOG = 22;   // zoveel vakjes stof heeft elke helft van het gordijn
const GEEN = [0, 1, 1, 0];

export class Beeldbouwer {
  /** Gooit een fout als deze browser geen WebGL2 heeft, of het zonder grafische chip moet doen: dan hapert de zaal, en de film erbij. */
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
    if (!gl) throw new Error('geen WebGL2 op een grafische chip');
    this.canvas = canvas; this.doelen = [];
    this.fijn = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));   // rekenen met meer dan 256 tinten
    this.schuin = gl.getExtension('EXT_texture_filter_anisotropic');   // plaatjes waar je schuin op kijkt blijven scherp
    const maak = fragment => maakProgramma(gl, PLEK, fragment);
    this.p = { laag: maak(LAAG), stof: maak(STOF), strook: maak(STROOKBEELD), gat: maak(GAT), naam: maak(NAAM), slot: maakProgramma(gl, VLAK, SLOT) };
    this.leeg = leegPlaatje(gl); this.strook = leegPlaatje(gl); this.tekst = leegPlaatje(gl); this.namen = null;
    this.vlak = maakVorm(gl, [-1, -1, 1, -1, -1, 1, 1, 1], [2], vierhoeken(1));
    this.#maakZaal(); this.#maakGordijn();
  }

  /* ---------- de vormen in de zaal ---------- */
  #maakZaal() {
    const gl = this.gl, { half: W, hoog: H, toneel: T, lijst: L, rand: R, achter: A } = ZAAL, F = DOEK;
    const muur = (...v) => maakVorm(gl, v.flat(2), [3], vierhoeken(v.length));
    const plat = (y0, z0, y1, z1) => [[-W, y0, z0], [W, y0, z0], [-W, y1, z1], [W, y1, z1]], zij = x => [[x, 0, L], [x, 0, A], [x, H, L], [x, H, A]];
    this.opening = muur(plat(0, .05, H, .05));   // achter het gordijn
    // de voorwand, het toneel met zijn rand, de vloer (eerst vlak, dan omhoog), het plafond en de zijmuren
    this.doos = muur(plat(T, L, H, L), plat(T, L, T, R), plat(0, R, T, R), plat(0, R, 0, HELLING), plat(0, HELLING, vloer(A), A), plat(H, L, H, A), zij(-W), zij(W));
    this.rijen = Array.from({ length: RIJEN }, (_, r) => {   // elke rij is een gebogen strook, van de vloer tot boven de hoofden
      const { y, z } = rij(r), punten = [], hoeken = [], N = 24;
      for (let i = 0; i <= N; i++) {
        const x = (i / N * 2 - 1) * W, zx = z - bocht(x) - .1; punten.push(x, y, zx, x, y + 1.6, zx);
        if (i) hoeken.push(...[-2, 0, -1, -1, 0, 1].map(h => i * 2 + h));
      }
      return maakVorm(gl, punten, [3], hoeken);
    });
    const [x, o, b] = [F.b / 2, F.y - F.h / 2, F.y + F.h / 2];
    this.doekvlak = maakVorm(gl, [-x, o, F.z, 0, 1, x, o, F.z, 1, 1, -x, b, F.z, 0, 0, x, b, F.z, 1, 0], [3, 2], vierhoeken(1));
  }
  /** Het gordijn: elk punt stof beweegt mee, en onthoudt waar het dicht en open hangt (daar haalt het zijn licht vandaan). */
  #maakGordijn() {
    const gl = this.gl, D = this.doek = new Doek(GORDIJN), n = (BREED + 1) * (HOOG + 1), vast = [], hoeken = [];
    this.#elkPunt((kant, w, y) => { vast.push(...D.punt(kant, w, y, -1, 6).slice(0, 3), ...D.punt(kant, w, y, 60, 6).slice(0, 3)) });
    for (const h of [0, n]) for (let b = 0; b < HOOG; b++) for (let a = 0; a < BREED; a++) { const o = h + b * (BREED + 1) + a, op = o + BREED + 1; hoeken.push(o, o + 1, op, op, o + 1, op + 1) }
    const v = gl.createVertexArray(), kant = (plek, aantal, stap, vanaf) => { gl.enableVertexAttribArray(plek); gl.vertexAttribPointer(plek, aantal, gl.FLOAT, false, stap, vanaf) };
    this.punten = new Float32Array(n * 2 * 5); this.stofbuffer = gl.createBuffer(); gl.bindVertexArray(v);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.stofbuffer); gl.bufferData(gl.ARRAY_BUFFER, this.punten.byteLength, gl.DYNAMIC_DRAW); kant(0, 3, 20, 0); kant(1, 2, 20, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vast), gl.STATIC_DRAW); kant(2, 3, 24, 0); kant(3, 3, 24, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(hoeken), gl.STATIC_DRAW); gl.bindVertexArray(null);
    this.gordijn = { v, n: hoeken.length, soort: gl.UNSIGNED_INT }; this.schuif(DICHT);
  }
  #elkPunt(fn) {
    const { y0, y1 } = GORDIJN;
    for (const kant of [-1, 1]) for (let b = 0; b <= HOOG; b++) for (let a = 0; a <= BREED; a++) fn(kant, a / BREED, y0 - .02 + (y1 - y0) * (b / HOOG));
  }
  /** Hang het gordijn zoals het op moment t hangt: DICHT, 0 = begint te schuiven, DUUR = open. */
  schuif(t) {
    if (t === this.t) return;
    this.t = t; const { gl, punten, doek } = this; let i = 0;
    this.#elkPunt((kant, w, y) => { punten.set(doek.punt(kant, w, y, t, DUUR), i); i += 5 });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.stofbuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, punten);
  }

  /* ---------- plaatjes ---------- */
  /** Een berekend plaatje (bitmap uit core/plaat.js) naar de grafische chip. */
  plaatje(bitmap) { const t = leegPlaatje(this.gl); vulPlaatje(this.gl, t, bitmap, { klaar: true, kleiner: true }); this.#scherp(); return t }
  #scherp() { if (this.schuin) this.gl.texParameterf(this.gl.TEXTURE_2D, this.schuin.TEXTURE_MAX_ANISOTROPY_EXT, 4) }
  weg(plaatje) { this.gl.deleteTexture(plaatje) }
  zetStrook(canvas) { vulPlaatje(this.gl, this.strook, canvas) }
  zetTekst(canvas) { vulPlaatje(this.gl, this.tekst, canvas, { kleiner: true }) }   // de kleinere maten zijn voor de gloed om de letters
  /** Naamplaatjes op de rugleuningen. lijst = [{plek: [rij, stoel]}], canvas = de namen onder elkaar, elk op een even hoge strook. */
  zetNamen(lijst, canvas) {
    const n = lijst.length, punten = lijst.flatMap(({ plek }, k) => {
      const p = stoelplek(...plek), c = Math.cos(p.draai), s = Math.sin(p.draai);
      return [[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([a, b]) => {   // de vier hoeken: het plaatje draait mee met de stoel en leunt iets achterover
        const x = a * .13, y = .784 + b * .0366, z = -.0212 + b * .0037;
        return [p.x + x * c + z * s, p.y + y, p.z - x * s + z * c, (a + 1) / 2, (k + (1 - b) / 2) / n];
      });
    });
    this.naamrij = lijst[0].plek[0]; this.naamvlak = maakVorm(this.gl, punten, [3, 2], vierhoeken(n));
    this.namen = leegPlaatje(this.gl); vulPlaatje(this.gl, this.namen, canvas, { kleiner: true }); this.#scherp();
  }

  /* ---------- tekenen ---------- */
  /** De maat van het beeld in beeldpunten. glad = met extra meetpunten, voor een scherm met grote beeldpunten: dan heeft het gordijn geen trapjes. */
  maat(b, h, glad) {
    if (this.b === b && this.h === h && this.glad === glad) return;
    const gl = this.gl, soort = this.fijn ? gl.RGBA16F : gl.RGBA8, lijm = (plek, r) => gl.framebufferRenderbuffer(gl.FRAMEBUFFER, plek, gl.RENDERBUFFER, r);
    Object.assign(this, { b, h, glad }); Object.assign(this.canvas, { width: b, height: h });
    for (const d of this.doelen) { gl.deleteFramebuffer(d.f); if (d.uit !== d.f) gl.deleteFramebuffer(d.uit); gl.deleteTexture(d.t); d.buffers.forEach(r => gl.deleteRenderbuffer(r)) }
    const n = glad ? Math.min(4, Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, soort, gl.SAMPLES) ?? []))) : 0;
    this.doelen = [0, 1].map(() => {   // twee, want onderweg naar je stoel lopen er twee sets door elkaar
      const t = leegPlaatje(gl), uit = gl.createFramebuffer(), buffers = [gl.createRenderbuffer()]; let f = uit;
      gl.texImage2D(gl.TEXTURE_2D, 0, soort, b, h, 0, gl.RGBA, this.fijn ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, uit); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      if (n > 1) {
        f = gl.createFramebuffer(); buffers.push(gl.createRenderbuffer()); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindRenderbuffer(gl.RENDERBUFFER, buffers[1]);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, soort, b, h); lijm(gl.COLOR_ATTACHMENT0, buffers[1]);
      }
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffers[0]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n > 1 ? n : 0, gl.DEPTH_COMPONENT24, b, h); lijm(gl.DEPTH_ATTACHMENT, buffers[0]);
      return { t, f, uit, buffers };
    });
  }

  /** De zaal met de plaatjes van één set, als gemeten licht. */
  #tekenSet(doel, set, s) {
    const { gl, p, leeg } = this, L = set.lagen, vast = { oog: s.oog, beeld: s.beeld, bak: set.oog, film: s.kleur, tint: s.tint, belichting: s.belichting };
    const open = s.open && L.voorO ? 1 : 0, doek = open ? s.doek : 0;   // de plaatjes van bij de deur hebben alleen een dicht gordijn
    const teken = (programma, vorm, waarden) => { zetWaarden(gl, programma, { ...vast, ...waarden }, leeg); tekenVorm(gl, vorm) };
    const laag = (vorm, h, v, d, g, deel = 1) => teken(p.laag, vorm, { A: h?.beelden.h, B: v?.beelden.v, C: d?.beelden.d, vA: h?.vak ?? GEEN, vB: v?.vak ?? GEEN, vC: d?.vak ?? GEEN, g, deel });
    gl.bindFramebuffer(gl.FRAMEBUFFER, doel.f); gl.viewport(0, 0, this.b, this.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
    if (open) {
      laag(this.opening, L.toneel, L.toneel, L.toneel, [s.zaal, s.voet, s.doek]);
      if (s.film) { gl.disable(gl.BLEND); teken(p.gat, this.doekvlak, {}); gl.enable(gl.BLEND) }
      else if (s.aftel) teken(p.strook, this.doekvlak, { F: this.strook });
    }
    if (s.kier > 0) laag(this.opening, L.strook, L.strook, null, [s.zaal, s.voet, 0], s.kier);   // het licht onder het dichte gordijn door
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    const G = L.gordijn, O = L.gordijnO;
    teken(p.stof, this.gordijn, {
      A: G.beelden.h, B: G.beelden.v, H: O?.beelden.h, C: O?.beelden.v, D: O?.beelden.d, T: this.tekst, F: this.strook, vD: G.vak, vO: O?.vak ?? G.vak, tekst: TEKSTVLAK,
      g: [s.zaal, s.voet, s.doek], opTekst: s.tekst, opFilm: s.opGordijn, open, plooien: s.plooien
    });
    gl.disable(gl.DEPTH_TEST);
    laag(this.doos, L.voor, L.voor, L.voorO, [s.zaal, s.voet, doek]);
    for (let r = 0; r < RIJEN; r++) {   // van voor naar achter: elke rij staat voor de vorige
      if (!L['rij' + r]) continue;
      laag(this.rijen[r], L['rij' + r], null, L['rijO' + r], [Math.max(s.zaal, .0001), 0, doek]);
      if (r === this.naamrij && this.namen && s.namen) teken(p.naam, this.naamvlak, { T: this.namen, g: s.zaal });
    }
    if (doel.f !== doel.uit) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, doel.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, doel.uit);
      gl.blitFramebuffer(0, 0, this.b, this.h, 0, 0, this.b, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    }
  }
  /**
   * s = { sets: [set] of [van, naar], tussen, oog, beeld: [links, rechts, boven, onder], zaal, voet, doek: hoeveel van elk licht, kleur: van het doek,
   * open, kier, film, aftel, tekst, opGordijn, namen: op de stoelen, belichting, tint, plooien, waas, rand }. set = { oog, lagen: { naam: { vak, beelden: { h, v, d } } } }
   */
  teken(s) {
    const gl = this.gl, [a, b] = s.sets, k = s.oog[2] / (s.oog[2] - DOEK.z);
    this.#tekenSet(this.doelen[0], a, s); if (b) this.#tekenSet(this.doelen[1], b, s);
    const gloed = (b && s.tussen > .5 ? b : a).lagen.gloed;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.b, this.h); gl.disable(gl.BLEND);
    zetWaarden(gl, this.p.slot, {
      A: this.doelen[0].t, B: this.doelen[1].t, tussen: b ? s.tussen : 0, GH: gloed.beelden.h, GV: gloed.beelden.v, vG: gloed.vak, beeld: s.beeld, g: [s.zaal, s.voet, s.doek],
      film: s.kleur, belichting: s.belichting, tint: s.tint, rand: s.rand, waas: s.waas, scherm: [s.oog[0] - s.oog[0] * k, s.oog[1] + (DOEK.y - s.oog[1]) * k, DOEK.b / 2 * k, DOEK.h / 2 * k]
    }, this.leeg);
    tekenVorm(gl, this.vlak);
  }
}
