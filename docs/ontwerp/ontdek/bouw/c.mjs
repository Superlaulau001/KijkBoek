// C: De aftiteling. Boven het doek, daaronder rollen de namen. De naam in het midden bepaalt wat er op het doek staat.
import { t, W, wortel, tabbalk, KN, img, als, knop, kijk, KIJKLOGICA, blob, lijntje, rond } from './blokken.mjs'; import { MAKERS, HUIZEN, DAGEN } from './data.mjs';
const mk = Object.keys(MAKERS), hk = Object.keys(HUIZEN), HUISTINT = { was: '#F9B23C', boot: '#3F6BE0', toren: '#E0A15A', trap: '#EC6A5E', kas: '#4DB57C', bad: '#36B7BD' };
const SPEEL = '<path d="m6 5 6 6 6-6M6 13l6 6 6-6"></path>', PAUZE = '<path d="M8.500 6v12M15.500 6v12"></path>';
/** Wat er op het doek komt per naam. */
const OP = { ...Object.fromEntries(mk.map(k => { const m = MAKERS[k]; return [k, { src: blob('n-' + m.film), titel: m.titel, r: `${m.min} minuten. ${m.zin}`, zin: m.zin, tint: m.tint, film: m.film }] })), ...Object.fromEntries(hk.map(k => { const h = HUIZEN[k]; return [k, { src: blob('w-' + k), titel: h.naam, r: `${h.plaats}, ${h.stoelen}. ${h.kort}`, zin: h.zin, tint: HUISTINT[k], film: '' }] })) };
const naam = (k, inh, m) => `<li id="n_${k}" data-naam="${k}" style="margin:0">${knop(`display:block;width:100%;padding:${m}px 0;text-align:center;color:{{ n_${k}.kleur }};transition:color .25s;`, inh, { doe: `n_${k}.kies`, x: ` aria-pressed="{{ n_${k}.aan }}"` })}</li>`;
export const C = {
  naam: 'Ontdek-C', titel: 'C De aftiteling', extra: `@keyframes knip{0%,55%{opacity:1}56%,100%{opacity:0}}\n`,
  html: () => wortel(`<header style="position:sticky;top:0;z-index:4;background:${t.bg}"><div style="position:relative;height:219px;overflow:hidden;background:#000">${Object.entries(OP).map(([k, o]) => `<img src="${o.src}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:{{ n_${k}.beeld }};transition:opacity .35s">`).join('')}</div>
<div aria-live="polite" style="display:flex;align-items:center;gap:12px;box-sizing:border-box;min-height:94px;padding:10px 14px 11px 20px;border-bottom:1px solid ${t.lijn}"><div style="flex:1;min-width:0"><b style="display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;padding-bottom:2px;font-weight:600;font-size:22px;line-height:1.2;letter-spacing:-.01em">{{ nu.titel }}</b><span style="display:block;margin-top:2px;font-size:16px;line-height:1.3;color:${t.zacht}">{{ nu.r }}</span></div>${als('isfilm', kijk('film', `display:grid;place-items:center;flex:none;width:50px;height:50px;border-radius:8px;background:${t.accent};color:${t.opAccent};`, { kaal: 1, m: 24, label: 'Op je kijklijst zetten' }))}${als('ishuis', knop(`display:grid;place-items:center;flex:none;height:50px;padding:0 14px;border-radius:8px;background:${t.vlak2};font-weight:600;font-size:16px;`, 'Kaartjes'), false)}</div><div aria-hidden="true" style="position:absolute;left:0;right:0;top:100%;height:340px;background:radial-gradient(75% 100% at 50% 0, {{ nu.tint }}, transparent);opacity:.32;mix-blend-mode:screen;pointer-events:none"></div></header>
<main style="position:relative;padding:0 14px 40px"><div style="position:relative"><h1 style="margin:34px 0 0;text-align:center;font-weight:500;font-size:20px;line-height:1.3;letter-spacing:0">Deze namen sla je anders over</h1>
<ul style="margin:14px 0 0;padding:0;list-style:none">${mk.map(k => { const m = MAKERS[k]; return naam(k, `<span style="display:block;font-weight:600;font-size:58px;line-height:.92;letter-spacing:-.035em">${m.v}<br>${m.a}</span><span style="display:block;margin-top:9px;font-size:18px;line-height:1.3">${m.rol}</span>`, 19) }).join('')}</ul>
<h2 style="margin:54px 0 6px;text-align:center;font-weight:500;font-size:20px;line-height:1.3">Met dank aan deze filmhuizen</h2>
<ul style="margin:0;padding:0;list-style:none">${hk.map(k => { const h = HUIZEN[k], m = MAKERS[h.maker]; return naam(k, `<span style="display:block;font-weight:600;font-size:38px;line-height:1;letter-spacing:-.025em">${h.naam}</span><span style="display:block;margin-top:6px;font-size:18px;line-height:1.3">${m.titel}, ${h.nr === 22 ? 'vanavond' : `${h.nr} ${h.maand}`}</span>`, 14) }).join('')}</ul>
<h2 style="margin:58px 0 0;text-align:center;font-weight:500;font-size:20px;line-height:1.3">En binnenkort misschien</h2>
<p style="margin:12px 0 0;text-align:center;font-weight:600;font-size:58px;line-height:.92;letter-spacing:-.035em">jij<span aria-hidden="true" style="display:inline-block;width:5px;height:46px;margin-left:7px;background:${t.accent};animation:knip 1.1s infinite"></span></p>
<div style="padding:0 6px">${knop(KN() + 'width:100%;margin-top:26px;', 'Stuur je film in')}</div>
<p style="margin:44px 0 0;text-align:center;font-size:16px;line-height:1.5;color:${t.zacht}">Tijdens het maken van deze films<br>zijn 212 kroketten opgegeten.</p></div></main>
<div style="position:sticky;bottom:64px;z-index:4;height:0"><div style="position:absolute;right:16px;bottom:14px">${knop(`display:grid;place-items:center;width:48px;height:48px;border-radius:50%;background:${t.helder};color:${t.tekst};`, als('rolt', lijntje(PAUZE, 25, 3), false) + als('staat', lijntje(SPEEL, 25, 2.4)), { doe: 'speel', label: 'Laat de aftiteling rollen' })}</div></div>${tabbalk('margin-top:auto;')}`),
  logica: () => `const OP = ${JSON.stringify(OP)};
class Component extends DCLogic {
  constructor(props) { super(props); this.state = { lijst: [], nu: 'yara', rolt: false }; this.volg = () => this.kijkMidden(); }
  ${KIJKLOGICA}
  componentDidMount() { window.addEventListener('scroll', this.volg, { passive: true }); }
  componentWillUnmount() { window.removeEventListener('scroll', this.volg); cancelAnimationFrame(this.raf); }
  /* De naam die het dichtst bij het midden onder het doek staat, komt op het doek. */
  kijkMidden() {
    if (this.vast && performance.now() < this.vast) return;
    const lijn = 313 + (window.innerHeight - 313 - 64) * .36; let best = null, af = 1e9;
    for (const e of document.querySelectorAll('[data-naam]')) { const r = e.getBoundingClientRect(), d = Math.abs((r.top + r.bottom) / 2 - lijn); if (d < af) { af = d; best = e.dataset.naam; } }
    if (best && best !== this.state.nu) this.setState({ nu: best });
  }
  speel() {
    if (this.state.rolt) { cancelAnimationFrame(this.raf); this.setState({ rolt: false }); return; }
    this.setState({ rolt: true }); let vorige = performance.now(), plek = window.scrollY;
    const stap = n => { plek += (n - vorige) * .045; vorige = n; window.scrollTo(0, plek); if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 1) this.setState({ rolt: false }); else this.raf = requestAnimationFrame(stap); };
    this.raf = requestAnimationFrame(stap);
  }
  renderVals() {
    const s = this.state, nu = OP[s.nu], v = { nu, isfilm: !!nu.film, ishuis: !nu.film, film: this.kijk(nu.film || 'x'), rolt: s.rolt, staat: !s.rolt, speel: () => this.speel() };
    for (const k in OP) { const aan = k === s.nu; v['n_' + k] = { aan: String(aan), beeld: aan ? 1 : 0, kleur: aan ? '#FFFFFF' : '#7485D6', kies: () => { this.vast = performance.now() + 700; this.setState({ nu: k }); const e = document.getElementById('n_' + k), r = e.getBoundingClientRect(); window.scrollBy({ top: (r.top + r.bottom) / 2 - (313 + (window.innerHeight - 313 - 64) * .36), behavior: 'smooth' }); } }; }
    return v;
  }
}`,
};
