// Tekent een zaal op het scherm. De zaal zelf is vooraf berekend (licht, stof, haar): hier staan die plaatjes
// in de diepte achter elkaar, en komt erbij wat beweegt: gordijn, licht, tekst en film.
import { Doek } from './gordijn.js';

/* Maten van de zaal in meters: x = opzij, y = omhoog, z = naar achteren. Het doek hangt op z = 0. */
const W = 5.9, H = 8.5, S0 = .95, VOOR = .9, TONEEL = 1.96, ACHTER = 18.3;
const helling = z => Math.max(0, (z - 3.6) * .115);
export const rij = r => ({ z: 4.5 + r * .98, y: helling(4.5 + r * .98), n: r % 2 ? 18 : 17 });
export const stoelplek = (r, i) => { const R = rij(r), x = (i - (R.n - 1) / 2) * .57; return { x, y: R.y, z: R.z - .013 * x * x, draai: Math.atan(.026 * x) } };
const GORDIJN = { half: 5.05, y0: S0 + .05, y1: 6.5, z: .2, plooien: 21, stapel: .98, diepte: .078 };
export const FILMDOEK = { b: 7.8, h: 7.8 * 9 / 16, y: 3.42, z: -.12 }, TEKST = [-3.5, 3.5, 5, 2], DUUR = 6.2;

const LICHT = `
vec3 lin(vec3 s) { return s * (s * (s * .305306 + .682171) + .012523); }
const float E = 1.4;`;
const PLEK = `#version 300 es
layout(location = 0) in vec3 plek; layout(location = 1) in vec2 extra; layout(location = 2) in vec3 rust; layout(location = 3) in vec3 eind;
uniform vec3 oog; uniform vec4 beeld; out vec3 w; out vec2 e; out vec3 r; out vec3 o;
void main() { w = plek; e = extra; r = rust; o = eind; float d = oog.z - plek.z; vec2 s = oog.xy + (plek.xy - oog.xy) * oog.z / d, n = (s - beeld.xw) / vec2(beeld.y - beeld.x, beeld.z - beeld.w) * 2. - 1.; gl_Position = vec4(n * d, d - .1, d); }`;
/** Een vooraf berekend plaatje, geprojecteerd vanaf de plek waar het gemaakt is. */
const PLAAT = `
uniform vec3 bak; vec2 waar(vec3 w, vec4 vak) { vec2 s = bak.xy + (w.xy - bak.xy) * bak.z / (bak.z - w.z); return vec2((s.x - vak.x) / (vak.y - vak.x), (vak.z - s.y) / (vak.z - vak.w)); }
vec4 licht(sampler2D t, vec2 u) { vec4 c = texture(t, u); if (c.a < .003) return vec4(0.); vec3 s = lin(min(c.rgb / c.a, vec3(.998))); return vec4(s / (1. - s) / E * c.a, c.a); }`;
const KOP = `#version 300 es
precision highp float; in vec3 w; in vec2 e; in vec3 r; in vec3 o; out vec4 uit;`;

const LAAG = KOP + LICHT + PLAAT + `
uniform sampler2D A, B, C, N, S; uniform vec4 vA, vB, vC, vS; uniform vec3 g, film, nacht; uniform float deel, sterren, klok;
void main() {
  vec4 c = vec4(0.); if (g.x > 0.) c += licht(A, waar(w, vA)) * vec4(vec3(g.x), 1.); if (g.y > 0.) { vec4 v = licht(B, waar(w, vB)); c = vec4(c.rgb + v.rgb * g.y, max(c.a, v.a)); } if (g.z > 0.) { vec4 d = licht(C, waar(w, vC)); c = vec4(c.rgb + d.rgb * g.z * film, max(c.a, d.a)); }
  if (nacht.b > 0.) { vec3 n = licht(N, waar(w, vC)).rgb; c.rgb += mix(n, vec3(dot(n, vec3(.25, .45, .3))), .82) * nacht; }
  if (sterren > 0.) { vec2 s = bak.xy + (w.xy - bak.xy) * bak.z / (bak.z - w.z), q = floor(s * 7.); float r = fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); c.rgb += licht(S, waar(w, vS)).rgb * sterren * (.72 + .28 * sin(klok * (.7 + r * 1.9) + r * 40.)); }
  uit = c * deel;
}`;
/** Het gordijn: het licht dicht en open schuift in elkaar over. Tekst en film komen erop als licht uit de projector achter in de zaal. */
const STOF = KOP + LICHT + PLAAT + `
uniform sampler2D A, B, C, D, H, T, F; uniform vec4 vD, vO, tekst; uniform vec3 g, film; uniform float opTekst, opFilm, open, plooien;
const vec3 LENS = vec3(1.1, 5.4, 17.);
vec2 straal(vec3 w, float z) { return LENS.xy + (w.xy - LENS.xy) * (LENS.z - z) / (LENS.z - w.z); }
void main() {
  vec4 h = licht(A, waar(r, vD)), v = licht(B, waar(r, vD)); float k = e.y * open, a = h.a; vec3 c = h.rgb * g.x + v.rgb * g.y;
  // het stuk stof dat straks achter de lijst verdwijnt is daar donker; onderweg krijgt het daarom het licht van de plooien ernaast
  float rand = (abs(o.x) - 4.14) / .32; if (rand > 1.) rand = abs(mod(rand + 1., 2.) - 1.); vec2 uo = waar(vec3(sign(o.x) * (4.14 + rand * .32), o.yz), vO);
  if (k > 0.) { vec4 oh = licht(H, uo), ov = licht(C, uo), od = licht(D, uo); c = mix(c, oh.rgb * g.x + ov.rgb * g.y + od.rgb * g.z * film, k); a = mix(a, max(oh.a, a), k); }
  c *= mix(1., .42 + .74 * smoothstep(.02, .86, e.x), plooien);   // de dalen iets dieper: zo valt het fluweel zwaarder
  float plooi = clamp((h.r + v.r * .6) / .34, .12, 1.5) * (.4 + .6 * e.x);   // waar de stof licht vangt, vangt hij ook de letters
  vec2 ut = (straal(w, .3) - tekst.xw) / vec2(tekst.y - tekst.x, tekst.z - tekst.w); ut.y = 1. - ut.y; float t = texture(T, ut).r, gl = textureLod(T, ut, 4.2).r;
  if (opTekst > 0.) { if (ut.x > 0. && ut.x < 1. && ut.y > 0. && ut.y < 1.) { c += (t * vec3(1.02, .62, .35) * (.3 + .7 * plooi) + gl * vec3(.2, .05, .03) * plooi) * opTekst * h.a; } }
  if (opFilm > 0.) { vec2 u = (straal(w, ${FILMDOEK.z.toFixed(2)}) - vec2(-${(FILMDOEK.b / 2).toFixed(3)}, ${(FILMDOEK.y - FILMDOEK.h / 2).toFixed(3)})) / vec2(${FILMDOEK.b.toFixed(3)}, ${FILMDOEK.h.toFixed(3)}), d = min(u, 1. - u) * vec2(16., 9.); float in_ = smoothstep(-.05, 1.1, min(d.x, d.y)); if (in_ > 0.) c += lin(textureLod(F, vec2(u.x, 1. - u.y), 0.).rgb) * vec3(.25, .022, .02) * opFilm * plooi * in_ * h.a; }
  if (a < .02) discard; uit = vec4(c, a);
}`;
/** De toonkromme maakt van gemeten licht een schermkleur. De film gaat er omgekeerd doorheen, zodat zijn kleuren kloppen. */
const KROM = `
const vec4 K = vec4(2.35, .16, 2.18, .62); const float Z = .16;
vec3 krom(vec3 x) { x = max(x, 0.); return x * (K.x * x + K.y) / (x * (K.z * x + K.w) + Z); }
vec3 terug(vec3 y) { y = min(y, vec3(.93)); vec3 a = K.x - y * K.z, b = K.y - y * K.w; return (-b + sqrt(b * b + 4. * a * y * Z)) / (2. * a); }`;
const DOEKBEELD = KOP + LICHT + KROM + `
uniform sampler2D F; uniform float sterk, belichting; uniform vec3 tint; void main() { uit = vec4(terug(lin(texture(F, e).rgb)) / belichting / tint * sterk, 1.); }`;
const NAAM = KOP + `uniform sampler2D T; uniform float g; void main() { float a = smoothstep(.1, .56, texture(T, e, -.7).a); uit = vec4(vec3(.012, .005, .002) * g * a, a); }`;
const VLAK = `#version 300 es
layout(location = 0) in vec2 p; out vec2 u; void main() { u = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const SLOT = `#version 300 es
precision highp float; in vec2 u; out vec4 uit; ${LICHT} ${KROM}
uniform sampler2D A, B, GH, GV, O; uniform float tussen, belichting, rand, splits, stip, waas; uniform vec4 beeld, vG, vO, scherm; uniform vec3 g, film, tint;
vec3 toon(vec3 c) { float p = max(max(c.r, c.g), max(c.b, 1e-6)); float q = krom(vec3(p)).r; vec3 m = krom(c) * .45 + c / p * q * .55; return m + (q - m) * clamp((p - .8) / 4., 0., 1.) * .5; }
void main() {
  vec2 s = mix(beeld.xw, beeld.yz, u); vec3 c = texture(A, u).rgb; if (tussen > 0.) c = mix(c, texture(B, u).rgb, tussen);
  vec2 q = vec2((s.x - vG.x) / (vG.y - vG.x), (vG.z - s.y) / (vG.z - vG.w)); c += (lin(texture(GH, q).rgb) * g.x + lin(texture(GV, q).rgb) * g.y) * waas;
  // gloed van het filmdoek op de lucht in de zaal
  vec2 d = max(abs(s - scherm.xy) - scherm.zw, 0.); float af = length(d); c += film * g.z * .017 * exp(-af * .5) * smoothstep(0., 1.6, af);
  vec2 v = (u - vec2(.5, .53)) * vec2(1.05, 1.18); c *= 1. - rand * smoothstep(.36, .92, length(v));
  c = toon(c * belichting * tint); c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c));
  if (splits > 0. && u.x < splits) c = texture(O, vec2((s.x - vO.x) / (vO.y - vO.x), (vO.z - s.y) / (vO.z - vO.w))).rgb;
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + stip) * 43758.5453); uit = vec4(c + (n - .5) / 255., 1.);
}`;

export class Beeldbouwer {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('geen webgl2');
    this.canvas = canvas; this.zweef = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); this.scherp = gl.getExtension('EXT_texture_filter_anisotropic');
    this.p = { laag: this.#maak(PLEK, LAAG), stof: this.#maak(PLEK, STOF), doek: this.#maak(PLEK, DOEKBEELD), naam: this.#maak(PLEK, NAAM), slot: this.#maak(VLAK, SLOT) };
    this.leeg = this.#leegPlaatje(); this.vlak = this.#vorm([-1, -1, 1, -1, -1, 1, 1, 1], 2, [0, 1, 2, 2, 1, 3]);
    this.gat = this.#wand([[-W, 0, .05], [W, 0, .05], [-W, H, .05], [W, H, .05]]);
    // De zaal als doos: voorwand, toneel, vloer, zijmuren en plafond
    const wanden = [[[-W, S0, VOOR], [W, S0, VOOR], [-W, H, VOOR], [W, H, VOOR]], [[-W, S0, VOOR], [W, S0, VOOR], [-W, S0, TONEEL], [W, S0, TONEEL]], [[-W, 0, TONEEL], [W, 0, TONEEL], [-W, S0, TONEEL], [W, S0, TONEEL]], [[-W, 0, TONEEL], [W, 0, TONEEL], [-W, 0, 3.6], [W, 0, 3.6]], [[-W, 0, 3.6], [W, 0, 3.6], [-W, helling(ACHTER), ACHTER], [W, helling(ACHTER), ACHTER]], [[-W, H, VOOR], [W, H, VOOR], [-W, H, ACHTER], [W, H, ACHTER]]];
    for (const q of [-W, W]) wanden.push([[q, 0, VOOR], [q, 0, ACHTER], [q, H, VOOR], [q, H, ACHTER]]); this.doos = this.#wand(...wanden);
    this.rijen = Array.from({ length: 9 }, (_, r) => { const R = rij(r), p = [], ix = [], N = 24; for (let i = 0; i <= N; i++) { const x = (i / N * 2 - 1) * W, z = R.z - .013 * x * x - .1; p.push(x, R.y, z, x, R.y + 1.6, z); if (i) { const o = i * 2; ix.push(o - 2, o, o - 1, o - 1, o, o + 1) } } return this.#vorm(p, 3, ix) });
    const F = FILMDOEK; this.filmvlak = this.#vormUv([-F.b / 2, F.y - F.h / 2, F.z, 0, 1, F.b / 2, F.y - F.h / 2, F.z, 1, 1, -F.b / 2, F.y + F.h / 2, F.z, 0, 0, F.b / 2, F.y + F.h / 2, F.z, 1, 0], [0, 1, 2, 2, 1, 3]);
    this.#maakGordijn(); this.film = this.#losPlaatje(); this.tekst = this.#losPlaatje(); this.namen = null; this.doel = [];
  }
  /* ---------- klein gereedschap ---------- */
  #maak(v, f) {
    const gl = this.gl, p = gl.createProgram(); for (const [s, c] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(s); gl.shaderSource(o, c); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o) }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name] = { l: gl.getUniformLocation(p, a.name), t: a.type } } let t = 0; for (const n in u) if (u[n].t === gl.SAMPLER_2D) u[n].plek = t++; return { p, u };
  }
  #vorm(data, n, ix) { const gl = this.gl, v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, n, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); gl.bindVertexArray(null); return { v, n: ix.length } }
  #vormUv(data, ix) { const gl = this.gl, o = this.#vorm(data, 3, ix); gl.bindVertexArray(o.v); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12); gl.bindVertexArray(null); return o }
  #wand(...v) { const p = [], ix = []; v.forEach((q, i) => { p.push(...q.flat()); const o = i * 4; ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3) }); return this.#vorm(p, 3, ix) }
  #leegPlaatje() { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return t }
  #losPlaatje() { const gl = this.gl, t = this.#leegPlaatje(); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t }
  /** Een gewoon canvas (film, tekst, namen) naar de grafische chip. */
  zet(t, bron) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bron) }
  /** De tekst op het gordijn, met steeds kleinere maten erbij voor de gloed om de letters. */
  zetTekst(bron) { const gl = this.gl; this.zet(this.tekst, bron); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR) }
  plaatje(bron, dieper = true) {
    const gl = this.gl, t = this.#losPlaatje(); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !(bron instanceof ImageBitmap)); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bron);
    if (dieper) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (this.scherp) gl.texParameterf(gl.TEXTURE_2D, this.scherp.TEXTURE_MAX_ANISOTROPY_EXT, 4) } return t;
  }
  weg(t) { this.gl.deleteTexture(t) }
  #zo(P, w) { const gl = this.gl; gl.useProgram(P.p); for (const n in P.u) { const { l, t, plek } = P.u[n], v = w[n]; if (t === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + plek); gl.bindTexture(gl.TEXTURE_2D, v ?? this.leeg); gl.uniform1i(l, plek) } else if (v === undefined) continue; else if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else gl.uniform4fv(l, v) } }
  #teken(o, soort) { const gl = this.gl; gl.bindVertexArray(o.v); gl.drawElements(gl.TRIANGLES, o.n, soort ?? gl.UNSIGNED_SHORT, 0) }

  /* ---------- het gordijn ---------- */
  #maakGordijn() {
    const gl = this.gl, D = this.stof = new Doek(GORDIJN), NU = this.nu = 300, NV = this.nv = 22, N = (NU + 1) * (NV + 1) * 2, ix = []; this.punten = new Float32Array(N * 5); const vast = new Float32Array(N * 6); let i = 0;
    for (const k of [-1, 1]) for (let b = 0; b <= NV; b++) for (let a = 0; a <= NU; a++, i++) { const y = GORDIJN.y0 - .02 + (GORDIJN.y1 - GORDIJN.y0) * (b / NV), r = D.punt(k, a / NU, y, -1, 6), o = D.punt(k, a / NU, y, 60, 6); vast.set([r[0], r[1], r[2], o[0], o[1], o[2]], i * 6) }
    for (let h = 0; h < 2; h++) for (let b = 0; b < NV; b++) for (let a = 0; a < NU; a++) { const o = h * (NU + 1) * (NV + 1) + b * (NU + 1) + a; ix.push(o, o + 1, o + NU + 1, o + NU + 1, o + 1, o + NU + 2) }
    const v = gl.createVertexArray(); gl.bindVertexArray(v); this.stofbuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.stofbuf); gl.bufferData(gl.ARRAY_BUFFER, this.punten.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, vast, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 24, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ix), gl.STATIC_DRAW); gl.bindVertexArray(null);
    this.gordijn = { v, n: ix.length }; this.schuif(-1);
  }
  /** Zet het gordijn op tijd t: 0 = begint te schuiven, DUUR = open. */
  schuif(t) {
    if (t === this.t) return; this.t = t; const gl = this.gl, { nu, nv, punten: p, stof } = this; let i = 0;
    for (const k of [-1, 1]) for (let b = 0; b <= nv; b++) for (let a = 0; a <= nu; a++, i += 5) { const q = stof.punt(k, a / nu, GORDIJN.y0 - .02 + (GORDIJN.y1 - GORDIJN.y0) * (b / nv), t, DUUR); p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2]; p[i + 3] = q[3]; p[i + 4] = q[4] }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.stofbuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, p);
  }

  /* ---------- namen op de stoelen ---------- */
  zetNamen(lijst, canvas) {
    const d = [], ix = [], n = lijst.length; lijst.forEach(({ plek: [r, i] }, k) => { const p = stoelplek(r, i), c = Math.cos(p.draai), s = Math.sin(p.draai); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = a * .13, y = .784 + b * .0366, z = -.0212 + b * .0037; d.push(p.x + x * c + z * s, p.y + y, p.z - x * s + z * c, (a + 1) / 2, (k + (1 - b) / 2) / n) } const o = k * 4; ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3) });
    this.naamrij = lijst[0].plek[0]; this.naamvlak = this.#vormUv(d, ix); this.namen = this.plaatje(canvas);
  }

  /* ---------- tekenen ---------- */
  /** glad = met extra meetpunten per beeldpunt, voor schermen met grote beeldpunten: dan krijgt de rand van het gordijn geen trapjes. */
  maat(b, h, glad = false) {
    if (this.b === b && this.h === h && this.glad === glad) return; const gl = this.gl, soort = this.zweef ? gl.RGBA16F : gl.RGBA8; this.b = this.canvas.width = b; this.h = this.canvas.height = h; this.glad = glad; for (const d of this.doel) { gl.deleteFramebuffer(d.f); gl.deleteFramebuffer(d.uit); gl.deleteTexture(d.t); for (const r of d.r) gl.deleteRenderbuffer(r) }
    const n = glad ? Math.min(4, Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, soort, gl.SAMPLES) ?? []))) : 0;
    this.doel = [0, 1].map(() => {
      const t = this.#losPlaatje(), uit = gl.createFramebuffer(), r = [gl.createRenderbuffer()]; gl.texImage2D(gl.TEXTURE_2D, 0, soort, b, h, 0, gl.RGBA, this.zweef ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, uit); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); let f = uit;
      if (n > 1) { f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); r.push(gl.createRenderbuffer()); gl.bindRenderbuffer(gl.RENDERBUFFER, r[1]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, soort, b, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, r[1]) }
      gl.bindRenderbuffer(gl.RENDERBUFFER, r[0]); if (n > 1) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, b, h); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, b, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r[0]); return { t, f, uit, r };
    });
  }
  #klaar(d) { if (d.f === d.uit) return; const gl = this.gl; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, d.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, d.uit); gl.blitFramebuffer(0, 0, this.b, this.h, 0, 0, this.b, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST) }
  #kant(doel, set, s) {
    const gl = this.gl, L = set.lagen, uit = { oog: s.oog, beeld: s.beeld, bak: set.oog, film: s.film, klok: s.klok ?? 0 }, open = s.open && L.voorO ? 1 : 0, vD = L.gordijn.vak, plaat = (l, k) => l?.beelden[k]?.t, d = open ? s.doek : 0;
    const laag = (vorm, a, b, c, g, meer = {}) => { this.#zo(this.p.laag, { ...uit, A: plaat(a, 'h'), B: plaat(b, 'v'), C: plaat(c, 'd'), N: plaat(c, 'n'), vA: a?.vak, vB: b?.vak, vC: c?.vak, g, deel: 1, nacht: [0, 0, 0], sterren: 0, ...meer }); this.#teken(vorm) };
    gl.bindFramebuffer(gl.FRAMEBUFFER, doel.f); gl.viewport(0, 0, this.b, this.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
    if (open) { laag(this.gat, L.toneel, L.toneel, L.toneel, [s.zaal, s.voet, s.doek]); this.#zo(this.p.doek, { ...uit, F: this.film, sterk: s.filmaan, belichting: s.belichting, tint: s.tint ?? [1, 1, 1] }); this.#teken(this.filmvlak) }
    if (L.strook && s.strook > 0) laag(this.gat, L.strook, L.strook, null, [s.zaal, s.voet, 0], { deel: s.strook });
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); this.#zo(this.p.stof, { ...uit, A: plaat(L.gordijn, 'h'), B: plaat(L.gordijn, 'v'), H: plaat(L.gordijnO, 'h'), C: plaat(L.gordijnO, 'v'), D: plaat(L.gordijnO, 'd'), T: this.tekst, F: this.film, vD, vO: L.gordijnO?.vak ?? vD, tekst: TEKST, g: [s.zaal, s.voet, s.doek], opTekst: s.tekst, opFilm: s.opGordijn, open, plooien: s.plooien ?? 0 }); this.#teken(this.gordijn, gl.UNSIGNED_INT); gl.disable(gl.DEPTH_TEST);
    laag(this.doos, L.voor, L.voor, L.voorO, [s.zaal, s.voet, d], { nacht: L.voorO?.beelden.n && s.nacht ? s.nacht : [0, 0, 0], sterren: L.ster ? s.sterren ?? 0 : 0, S: plaat(L.ster, 'd'), vS: L.ster?.vak });
    if (s.rijen > 0) for (let r = 0; r < 9; r++) { const a = L['rij' + r]; if (!a) continue; laag(this.rijen[r], a, null, L['rijO' + r], [Math.max(s.zaal, s.nacht ? .035 : .0001), 0, d]); if (r === this.naamrij && this.namen) { this.#zo(this.p.naam, { ...uit, T: this.namen, g: s.zaal }); this.#teken(this.naamvlak) } }
  }
  /** s = { sets: [set, set2?], tussen, oog, beeld: [links, rechts, boven, onder], zaal, voet, doek, film: kleur, ... } */
  teken(s) {
    const gl = this.gl, [a, b] = s.sets; this.#kant(this.doel[0], a, s); this.#klaar(this.doel[0]); if (b && s.tussen > 0) { this.#kant(this.doel[1], b, s); this.#klaar(this.doel[1]) }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.b, this.h); gl.disable(gl.BLEND); const G = (b && s.tussen > .5 ? b : a), L = G.lagen.gloed, F = FILMDOEK, k = s.oog[2] / (s.oog[2] - F.z), schuin = q => [s.oog[0] + (q[0] - s.oog[0]) * k, s.oog[1] + (q[1] - s.oog[1]) * k];
    this.#zo(this.p.slot, { A: this.doel[0].t, B: this.doel[1].t, tussen: b ? s.tussen : 0, GH: L?.beelden.h?.t, GV: L?.beelden.v?.t, vG: L?.vak ?? [0, 1, 1, 0], beeld: s.beeld, g: [s.zaal, s.voet, s.doek], film: s.film, belichting: s.belichting, tint: s.tint ?? [1, 1, 1], rand: s.rand ?? .3, scherm: [...schuin([0, F.y]), F.b / 2 * k, F.h / 2 * k], waas: s.waas ?? .8, splits: s.splits ?? 0, O: s.oud?.t, vO: s.oud?.vak ?? [0, 1, 1, 0], stip: s.stip ?? 0 }); this.#teken(this.vlak);
  }
}
