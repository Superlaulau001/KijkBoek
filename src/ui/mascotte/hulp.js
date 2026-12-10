// Mascotte: kleine hulpjes die alle delen gebruiken (rekenen, easing, kleuren als CSS-variabele).
// Kleuren staan in src/styles/tokens.css als --mascotte-*; hier alleen de namen.
export const NS = 'http://www.w3.org/2000/svg';
export const $ = (s, r) => r.querySelector(s);
export const $$ = (s, r) => [...r.querySelectorAll(s)];
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const f = n => Math.round(n * 100) / 100;
export const esc = s => String(s).replace(/[&"<>]/g, c => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' }[c]));
export const E = {
  lin: t => t,
  out: t => 1 - (1 - t) ** 3,
  in: t => t * t * t,
  io: t => (t < .5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2),
  back: t => { const c = 1.8; return 1 + (c + 1) * ((t - 1) ** 3) + c * ((t - 1) ** 2) }
};

/** 'Verminder beweging' (iOS-instelling): dan ademt, springt en strooit hij niet, maar knippert en kijkt hij wel. */
const stilMQ = matchMedia('(prefers-reduced-motion: reduce)');
export const minder = () => stilMQ.matches;

/* kleuren (namen → CSS-variabelen) en verlopen (id's mascotte-*) */
export const K = n => `var(--mascotte-${n})`;
export const U = id => `url(#mascotte-${id})`;
export const kl = (fill, stroke) => `style="${fill ? `fill:${/^(url|none)/.test(fill) ? fill : K(fill)};` : ''}${stroke ? `stroke:${K(stroke)}` : ''}"`;

/* kleine tekenhulpjes voor figuren */
export const diepte = (vorm, dx = 5, dy = 4) => `<g transform="translate(${dx} ${dy})">${vorm(kl('bord-diep', 'lijn'))}</g>`;
export const randlicht = (d, w = 2) => `<path d="${d}" ${kl('none', 'randlicht')} stroke-opacity=".5" stroke-width="${w}" stroke-linecap="round"/>`;
