// blokken.mjs: dezelfde bouwstenen als de al gekozen schermen (kleuren, letters, knoppen, tabbalk).
import { blob, ic, maatje, rij, THEMA, TABS, F } from './basis.mjs';
export { blob, ic, maatje, rij, F };
export const t = THEMA.donker, NACHT = '#0A1240', W = 'font-family:Literata,Georgia,serif;font-style:italic;';
export const RESET = 'border:0;background:none;color:inherit;font:inherit;padding:0;margin:0;cursor:pointer;text-align:left;';
export const helmet = (extra = '') => `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jost:wght@400;500;600&family=Literata:ital,opsz,wght@1,7..72,400&display=swap">
<style>
button{${RESET}}
body{margin:0;background:${t.bg}}
a{color:${t.accent};text-decoration:none}a:hover{color:${t.tekst}}
button:focus-visible,a:focus-visible,select:focus-visible{outline:3px solid ${t.accent};outline-offset:3px}
p{text-wrap:pretty}h2{text-wrap:balance}
.rol{scrollbar-width:none}.rol::-webkit-scrollbar{display:none}
${extra}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style>`;
const zonder = css => css.split(RESET).join('');
export const knop = (css, inh, o = {}) => `<button type="button"${o.doe ? ` onClick="{{ ${o.doe} }}"` : ''}${o.label ? ` aria-label="${o.label}"` : ''}${o.x || ''} style="${zonder(css)}">${inh}</button>`;
export const link = (naar, css, inh, label = '') => `<a href="${naar}.dc.html"${label ? ` aria-label="${label}"` : ''} style="color:inherit;${css}">${inh}</a>`;
export const wortel = (inh, css = '') => `<div style="max-width:430px;margin:0 auto;min-height:100vh;display:flex;flex-direction:column;background:${t.bg};color:${t.tekst};font-family:Jost,Futura,system-ui,sans-serif;font-size:17px;line-height:1.4;-webkit-font-smoothing:antialiased;${css}">${inh}</div>`;
export const tabbalk = (css = '') => `<nav aria-label="Tabs" style="position:sticky;bottom:0;z-index:5;flex:none;display:flex;margin-top:auto;padding:0 8px 14px;background:${t.bg};border-top:1px solid ${t.lijn};${css}">${TABS.map(([n, i]) => { const op = n === 'Ontdek', st = `flex:1;display:grid;place-items:center;height:50px;box-sizing:border-box;margin-top:-1px;border-top:3px solid ${op ? t.accent : 'transparent'};color:${op ? t.tekst : t.zacht};`; return op ? `<a href="#" aria-label="Ontdek" aria-current="page" style="${st}">${ic(i, 25)}</a>` : link('Keuze-' + n, st, ic(i, 25), n) }).join('')}</nav>`;
export const h1 = s => `<h1 style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)">${s}</h1>`;
export const kop = (s, o = {}) => `<div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin:${o.m || '32px 0 11px'}"><h2 style="margin:0;font-weight:600;font-size:${o.f || 22}px;line-height:1.2;letter-spacing:-.01em">${s}</h2>${o.r ? `<span style="font-size:15px;color:${t.zacht}">${o.r}</span>` : ''}</div>`;
export const KN = vol => `display:flex;align-items:center;justify-content:center;gap:8px;min-height:50px;box-sizing:border-box;padding:0 16px;border-radius:8px;font-weight:600;font-size:17px;${vol ? `background:${t.accent};color:${t.opAccent};` : `background:${t.vlak2};color:${t.tekst};`}`;
export const lijntje = (p, m = 24, dik = 2) => `<svg viewBox="0 0 24 24" width="${m}" height="${m}" fill="none" stroke="currentColor" stroke-width="${dik}" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex:none" aria-hidden="true">${p}</svg>`;
export const img = (k, css, alt = '') => `<img src="${blob(k)}" alt="${alt}" style="display:block;object-fit:cover;${css}">`;
export const als = (waarde, inh, voor = true) => `<sc-if value="{{ ${waarde} }}" hint-placeholder-val="{{ ${voor} }}">${inh}</sc-if>`;
export const schuif = (gap, inh, css = '') => `<div class="rol" style="${rij(gap, `margin:0 -20px;padding:0 20px;${css}`)}">${inh}</div>`;
/** Kijklijstknop die echt wisselt. `v` = naam van een {op, mist, aan, zet} in de gegevens. */
export const kijk = (v, css = KN(1), o = {}) => `<button type="button" onClick="{{ ${v}.zet }}" aria-pressed="{{ ${v}.aan }}"${o.label ? ` aria-label="${o.label}"` : ''} style="${css}">${als(v + '.op', `${ic('vink', o.m || 21, { dik: 2.6 })}${o.kaal ? '' : '<span>Op je kijklijst</span>'}`, false)}${als(v + '.mist', `${ic('plus', o.m || 21, { dik: 2.6 })}${o.kaal ? '' : '<span>Kijklijst</span>'}`)}</button>`;
/** Rond hoofdje uit een portret. */
export const rond = (k, m, css = '') => `<img src="${blob('p-' + k)}" alt="" width="${m}" height="${m}" style="display:block;flex:none;width:${m}px;height:${m}px;object-fit:cover;object-position:50% 12%;border-radius:50%;${css}">`;
/** Stukje logica voor kijklijstknoppen. */
export const KIJKLOGICA = `kijk(k) { const op = this.state.lijst.includes(k); return { op, mist: !op, aan: String(op), zet: () => this.setState({ lijst: op ? this.state.lijst.filter(x => x !== k) : [...this.state.lijst, k] }) }; }`;
