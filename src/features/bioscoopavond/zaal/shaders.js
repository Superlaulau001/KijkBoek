// De kleine programma's voor de grafische chip (GLSL). Overgenomen uit het ontwerp van de zaal (docs/ontwerp/bioscoopzaal); beeldbouwer.js gebruikt ze.
// Licht staat overal als gemeten licht en pas in SLOT wordt het een schermkleur. h, v en d in de namen: zaallicht, voetlicht, en licht van het doek.
import { DOEK } from './maten.js';

const kort = n => n.toFixed(3);
const LICHT = `
vec3 lin(vec3 s) { return s * (s * (s * .305306 + .682171) + .012523); }
const float E = 1.4;`;
const KOP = `#version 300 es
precision highp float; in vec3 w; in vec2 e; in vec3 r; in vec3 o; out vec4 uit;`;
/** Een vooraf berekend plaatje, geprojecteerd vanaf de plek (bak) waar het gemaakt is. */
const PLAAT = `
uniform vec3 bak;
vec2 waar(vec3 w, vec4 vak) { vec2 s = bak.xy + (w.xy - bak.xy) * bak.z / (bak.z - w.z); return vec2((s.x - vak.x) / (vak.y - vak.x), (vak.z - s.y) / (vak.z - vak.w)); }
vec4 licht(sampler2D t, vec2 u) { vec4 c = texture(t, u); if (c.a < .003) return vec4(0.); vec3 s = lin(min(c.rgb / c.a, vec3(.998))); return vec4(s / (1. - s) / E * c.a, c.a); }`;
/** De toonkromme maakt van gemeten licht een schermkleur. De aftelstrook gaat er omgekeerd doorheen, zodat zijn kleuren kloppen. */
const KROM = `
const vec4 K = vec4(2.35, .16, 2.18, .62); const float Z = .16;
vec3 krom(vec3 x) { x = max(x, 0.); return x * (K.x * x + K.y) / (x * (K.z * x + K.w) + Z); }
vec3 terug(vec3 y) { y = min(y, vec3(.93)); vec3 a = K.x - y * K.z, b = K.y - y * K.w; return (-b + sqrt(b * b + 4. * a * y * Z)) / (2. * a); }`;

/** Van een punt in de zaal (meters) naar een plek op het scherm. */
export const PLEK = `#version 300 es
layout(location = 0) in vec3 plek; layout(location = 1) in vec2 extra; layout(location = 2) in vec3 rust; layout(location = 3) in vec3 eind;
uniform vec3 oog; uniform vec4 beeld; out vec3 w; out vec2 e; out vec3 r; out vec3 o;
void main() {
  w = plek; e = extra; r = rust; o = eind; float d = oog.z - plek.z;
  vec2 s = oog.xy + (plek.xy - oog.xy) * oog.z / d, n = (s - beeld.xw) / vec2(beeld.y - beeld.x, beeld.z - beeld.w) * 2. - 1.;
  gl_Position = vec4(n * d, d - .1, d);
}`;
/** Eén laag van de zaal: hoeveel van elk licht telt mee (g), en de kleur van het licht van het doek (film). */
export const LAAG = KOP + LICHT + PLAAT + `
uniform sampler2D A, B, C; uniform vec4 vA, vB, vC; uniform vec3 g, film; uniform float deel;
void main() {
  vec4 c = vec4(0.);
  if (g.x > 0.) c += licht(A, waar(w, vA)) * vec4(vec3(g.x), 1.);
  if (g.y > 0.) { vec4 v = licht(B, waar(w, vB)); c = vec4(c.rgb + v.rgb * g.y, max(c.a, v.a)); }
  if (g.z > 0.) { vec4 d = licht(C, waar(w, vC)); c = vec4(c.rgb + d.rgb * g.z * film, max(c.a, d.a)); }
  uit = c * deel;
}`;
/** Het gordijn: het licht dicht en open schuift in elkaar over. Tekst en aftelstrook komen erop als licht uit de projector achter in de zaal. */
export const STOF = KOP + LICHT + PLAAT + `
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
  if (opTekst > 0. && ut.x > 0. && ut.x < 1. && ut.y > 0. && ut.y < 1.) c += (t * vec3(1.02, .62, .35) * (.3 + .7 * plooi) + gl * vec3(.2, .05, .03) * plooi) * opTekst * h.a;
  if (opFilm > 0.) {
    vec2 u = (straal(w, ${kort(DOEK.z)}) - vec2(-${kort(DOEK.b / 2)}, ${kort(DOEK.y - DOEK.h / 2)})) / vec2(${kort(DOEK.b)}, ${kort(DOEK.h)}), d = min(u, 1. - u) * vec2(16., 9.);
    float in_ = smoothstep(-.05, 1.1, min(d.x, d.y)); if (in_ > 0.) c += lin(textureLod(F, vec2(u.x, 1. - u.y), 0.).rgb) * vec3(.25, .022, .02) * opFilm * plooi * in_ * h.a;
  }
  if (a < .02) discard; uit = vec4(c, a);
}`;
/** De aftelstrook op het doek. */
export const STROOKBEELD = KOP + LICHT + KROM + `
uniform sampler2D F; uniform float belichting; uniform vec3 tint; void main() { uit = vec4(terug(lin(texture(F, e).rgb)) / belichting / tint, 1.); }`;
/** Een gat in het beeld, precies op het doek: daar kijk je naar de <video> die achter het canvas speelt. */
export const GAT = KOP + 'void main() { uit = vec4(0.); }';
export const NAAM = KOP + `
uniform sampler2D T; uniform float g; void main() { float a = smoothstep(.1, .56, texture(T, e, -.7).a); uit = vec4(vec3(.012, .005, .002) * g * a, a); }`;

export const VLAK = `#version 300 es
layout(location = 0) in vec2 p; out vec2 u; void main() { u = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
/** Als laatste: van gemeten licht naar schermkleuren. A en B zijn de zaal bij de deur en op je stoel; onderweg schuiven ze in elkaar over. */
export const SLOT = `#version 300 es
precision highp float; in vec2 u; out vec4 uit; ${LICHT} ${KROM}
uniform sampler2D A, B, GH, GV; uniform float tussen, belichting, rand, waas; uniform vec4 beeld, vG, scherm; uniform vec3 g, film, tint;
vec3 toon(vec3 c) {
  float p = max(max(c.r, c.g), max(c.b, 1e-6)), q = krom(vec3(p)).r; vec3 m = krom(c) * .45 + c / p * q * .55;
  m += (q - m) * clamp((p - .8) / 4., 0., 1.) * .5; return mix(m * 12.92, 1.055 * pow(max(m, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, m));
}
void main() {
  vec4 t = texture(A, u); if (tussen > 0.) t = mix(t, texture(B, u), tussen);
  float dek = clamp(t.a, 0., 1.); vec3 c = t.rgb / max(dek, .004);   // dek = 0 in het gat van de film
  // licht dat in de lucht blijft hangen: van de lampen, en rond het doek. Dat ligt ook een beetje over de film
  vec2 s = mix(beeld.xw, beeld.yz, u), q = vec2((s.x - vG.x) / (vG.y - vG.x), (vG.z - s.y) / (vG.z - vG.w));
  vec3 nevel = (lin(texture(GH, q).rgb) * g.x + lin(texture(GV, q).rgb) * g.y) * waas;
  float af = length(max(abs(s - scherm.xy) - scherm.zw, 0.)); nevel += film * g.z * .017 * exp(-af * .5) * smoothstep(0., 1.6, af);
  float hoek = 1. - rand * smoothstep(.36, .92, length((u - vec2(.5, .53)) * vec2(1.05, 1.18)));   // de hoeken iets donkerder
  c = toon((c + nevel) * hoek * belichting * tint); vec3 over = dek < .999 ? toon(nevel * hoek * belichting * tint) : vec3(0.);
  float ruis = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);   // een heel klein beetje ruis: anders zie je strepen in het donker
  uit = vec4((c + (ruis - .5) / 255.) * dek + over * (1. - dek), dek);
}`;
