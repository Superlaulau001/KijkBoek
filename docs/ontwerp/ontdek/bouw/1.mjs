// 1: Van één naar iedereen. Eén jonge maker vult het scherm. Zoom uit, en de hele crew staat eromheen.
import { t, W, wortel, tabbalk, kop, KN, img, als, knop, KIJKLOGICA, blob, lijntje } from './blokken.mjs'; import { MAKERS } from './data.mjs'; import { CREW, ROEP, PLEK, VERTELT, VOLG, tel } from './crew.mjs'; import { L, R, FB, FH, pc, knoppen, opsom, gezichten, spotje, crewData, hoofden, vraag, OVER, FILMS, extra } from './samen.mjs';
const GX = 192, GY = 236, GS = 2.86, LAAG = 'position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:cover;object-position:50% 100%;', ZOOM = 'cubic-bezier(.3,.7,.2,1)';
/* Kleur van de kop bovenin het portret; op de crewfoto verdwijnt de kop, dan is de foto vrij. */
const D = '#050A2E', BOVEN = { bo: '#FFFFFF' };
const beeld = VOLG.map(k => { const f = MAKERS[k].film, [x, y] = PLEK[f][k]; return `<img src="${blob('c-' + f)}" alt="" style="${LAAG}transform-origin:${pc(x, FB)} ${pc(y, FH)};transform:{{ c_${k}.vorm }};opacity:{{ c_${k}.zicht }};transition:transform .65s ${ZOOM}">` }).join('\n') + '\n' + VOLG.map(k => `<img src="${blob(k === 'yara' ? 'm-omslag' : 'g-' + k)}" alt="{{ p_${k}.alt }}" style="${LAAG}transform-origin:${pc(GX, FB)} ${pc(GY, FH)};transform:{{ p_${k}.vorm }};opacity:{{ p_${k}.zicht }};transition:transform .65s ${ZOOM},opacity .3s">`).join('\n');
const rondje = (doe, p, label) => knop(`display:grid;place-items:center;flex:none;width:48px;height:48px;border-radius:50%;background:${t.vlak2};`, lijntje(p, 24, 2.4), { doe, label });
const stand = (v, tekst) => `<button type="button" onClick="{{ ${v}.zet }}" aria-pressed="{{ ${v}.aan }}" style="min-width:92px;min-height:44px;padding:0 16px;border-radius:6px;text-align:center;font-weight:600;font-size:17px;background:{{ ${v}.vlak }};color:{{ ${v}.tekst }}">${tekst}</button>`;
const lijf = k => { const m = MAKERS[k], v = VERTELT[k], mee = CREW[m.film].slice(1).map(([w]) => w); return als('is_' + k, `${als('een', `<p style="${W}margin:24px 0 0;font-size:24px;line-height:1.36">${m.zegt}</p><p style="margin:12px 0 0;color:${t.zacht}">${OVER[k]}</p>`)}
${img('n-' + m.film, 'width:100%;aspect-ratio:16/9;margin-top:26px;border-radius:8px;', 'Beeld uit ' + m.titel)}<div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-top:14px"><h2 style="margin:0;font-weight:600;font-size:${m.titel.length > 18 ? 28 : 34}px;line-height:1.05;letter-spacing:-.02em">${m.titel}</h2><span style="flex:none;color:${t.zacht}">${m.min} minuten</span></div><p style="margin:7px 0 0;font-size:18px">${m.zin}</p>${knoppen(m)}
${knop('display:block;width:100%;margin:32px 0 26px;', `${hoofden(mee, 54, 10)}<span style="display:block;margin-top:11px;font-size:18px;line-height:1.4">${opsom(mee.map(w => ROEP[w]))} deden mee. <span style="color:${t.accent};font-weight:500">Zoom uit en zie iedereen</span></span>`, { doe: 'samen' })}
${vraag('Wat kostte je film?', v.kost)}${vraag('Wat ging er mis?', v.mis)}`, k === 'yara') };
export const EEN = {
  naam: 'Ontdek-1', titel: '1 Van één naar iedereen', extra,
  html: () => wortel(`<main style="padding:0 20px 36px;overflow:hidden">
<section aria-label="Nieuwe makers" onTouchStart="{{ raak }}" onTouchEnd="{{ los }}" style="position:relative;aspect-ratio:390/642;margin:0 -20px;overflow:hidden">
<div style="position:absolute;left:0;right:0;top:0;aspect-ratio:390/580;overflow:hidden;container-type:inline-size">${beeld}
<div aria-hidden="true" style="position:absolute;inset:0;pointer-events:none;opacity:{{ waas }};transition:opacity .4s;background:linear-gradient(to top,${t.bg},rgba(5,10,46,.86) 12%,rgba(5,10,46,.62) 22%,rgba(5,10,46,0) 38%)"></div><div aria-hidden="true" style="position:absolute;left:0;right:0;bottom:0;height:9%;pointer-events:none;background:linear-gradient(to top,${t.bg},rgba(5,10,46,0))"></div>${als('uit', spotje(), false)}
${VOLG.map(k => als('tik_' + k, gezichten(MAKERS[k].film, (f, w) => `g_${f}_${w}`), false)).join('')}</div>
<div style="position:absolute;left:20px;right:20px;top:14px;display:flex;align-items:baseline;justify-content:space-between;gap:12px;color:{{ boven }};opacity:{{ waas }};transition:opacity .25s;pointer-events:none"><h1 style="margin:0;font-weight:600;font-size:24px;line-height:1.2;letter-spacing:-.015em">Nieuwe makers</h1><span style="font-size:17px;font-weight:500">{{ nr }} van ${VOLG.length}</span></div>
${als('een', `<p style="position:absolute;left:18px;right:18px;bottom:74px;margin:0;font-weight:600;font-size:{{ maat }};line-height:.86;letter-spacing:-.04em;color:#FFFFFF;pointer-events:none">{{ v }}<br>{{ a }}</p>`)}
<div style="position:absolute;left:20px;right:20px;bottom:8px;display:flex;align-items:center;justify-content:space-between;gap:10px">${rondje('vorige', L, 'Vorige maker')}<div role="group" aria-label="Wie je ziet" style="display:flex;gap:3px;padding:3px;border-radius:9px;background:${t.vlak2}">${stand('s_een', '{{ v }}')}${stand('s_alle', 'Iedereen')}</div>${rondje('volgende', R, 'Volgende maker')}</div></section>
<div aria-live="polite">${als('uit', `<div style="min-height:128px;margin:22px 0 0">${als('groep', `<p style="margin:0;font-weight:600;font-size:32px;line-height:1.05;letter-spacing:-.025em">{{ v }} en {{ rest }} anderen</p><p style="margin:7px 0 0;font-size:18px">Tik op een gezicht om te zien wat diegene deed.</p>`)}${als('iemand', `<p style="margin:0;font-weight:600;font-size:32px;line-height:1.05;letter-spacing:-.025em">{{ w.n }}</p><p style="margin:7px 0 0;font-size:18px"><b style="font-weight:600">{{ w.wat }}</b> {{ w.z }}</p>`, false)}</div>`, false)}</div>
${VOLG.map(lijf).join('\n')}
${kop('Zeven makers, en plek voor jou', { m: '30px 0 13px' })}
<ul style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px 9px;margin:0;padding:0;list-style:none">${VOLG.map(k => `<li><button type="button" onClick="{{ ga_${k}.kies }}" aria-pressed="{{ ga_${k}.aan }}" style="display:block;width:100%;padding-bottom:4px">${img('p-' + k, 'width:100%;aspect-ratio:4/5;object-position:50% 0;border-radius:8px;outline:3px solid {{ ga_' + k + '.rand }};outline-offset:2px;')}<span style="display:block;margin-top:8px;font-weight:500;font-size:17px;line-height:1.2;text-align:center">${MAKERS[k].v}</span></button></li>`).join('')}<li><div style="display:grid;place-items:center;box-sizing:border-box;width:100%;aspect-ratio:4/5;border:2px dashed ${t.jij};border-radius:8px;color:${t.jij};font-weight:600;font-size:24px">Jij?</div></li></ul>
<p style="margin:26px 0 0;font-size:18px">Heb je net je eerste film af? Stuur hem in, met een foto van iedereen die meedeed.</p>${knop(KN() + 'width:100%;margin-top:15px;', 'Stuur je film in')}
</main>${tabbalk()}`),
  logica: () => `const K = ${JSON.stringify(VOLG)}, C = ${JSON.stringify(crewData())}, BOVEN = ${JSON.stringify(BOVEN)};
const M = ${JSON.stringify(Object.fromEntries(VOLG.map(k => { const m = MAKERS[k], [x, y, s] = PLEK[m.film][k]; return [k, { f: m.film, v: m.v, a: m.a, rest: tel(CREW[m.film].length - 1), maat: m.a.length > 7 ? '71px' : '84px', ver: `translate(${pc(GX - x, FB)}, ${pc(GY - y, FH)}) scale(${(GS / s).toFixed(3)})`, klein: `translate(${pc(x - GX, FB)}, ${pc(y - GY, FH)}) scale(${(s / GS).toFixed(4)})` }] })))};
class Component extends DCLogic {
  constructor(props) { super(props); this.state = { lijst: [], i: 0, uit: false, wie: '' }; this.begin = null; }
  ${KIJKLOGICA}
  naar(i) { this.setState({ i: (i + K.length) % K.length, wie: '' }); }
  boven() { window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  renderVals() {
    const s = this.state, nu = K[s.i], m = M[nu], crew = C[m.f], w = crew.find(c => c.k === s.wie), aan = s.uit && !!w;
    const stand = uit => ({ zet: () => this.setState({ uit, wie: '' }), aan: String(s.uit === uit), vlak: s.uit === uit ? '${t.helder}' : 'transparent', tekst: s.uit === uit ? '${t.tekst}' : '#C3CDF8' });
    const v = { nr: s.i + 1, v: m.v, a: m.a, rest: m.rest, maat: m.maat, boven: BOVEN[nu] || '${D}', uit: s.uit, een: !s.uit, waas: s.uit ? 0 : 1, groep: s.uit && !w, iemand: aan, s_een: stand(false), s_alle: stand(true),
      w: w ? { n: w.n, wat: w.w[0].toUpperCase() + w.w.slice(1) + '.', z: w.z } : { n: '', wat: '', z: '' }, spot: w ? { aan: 1, x: w.x, y: w.y, r: w.r } : { aan: 0, x: '50%', y: '50%', r: '12cqw' },
      vorige: () => this.naar(s.i - 1), volgende: () => this.naar(s.i + 1), samen: () => { this.setState({ uit: true, wie: '' }); this.boven(); },
      raak: e => { const p = e.touches[0]; this.begin = [p.clientX, p.clientY]; },
      los: e => { if (!this.begin) return; const p = e.changedTouches[0], dx = p.clientX - this.begin[0], dy = p.clientY - this.begin[1]; this.begin = null; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) this.naar(s.i + (dx < 0 ? 1 : -1)); } };
    K.forEach((k, i) => { const op = i === s.i; v['is_' + k] = op; v['tik_' + k] = op && s.uit; v['c_' + k] = { vorm: s.uit ? 'none' : M[k].ver, zicht: op ? 1 : 0 }; v['p_' + k] = { vorm: s.uit ? M[k].klein : 'none', zicht: op && !s.uit ? 1 : 0, alt: op ? (s.uit ? 'Crewfoto van ' : 'Portret van ') + M[k].v + ' ' + M[k].a : '' };
      v['ga_' + k] = { aan: String(op), rand: op ? '${t.tekst}' : 'transparent', kies: () => { this.setState({ i, uit: false, wie: '' }); this.boven(); } }; v['f_' + M[k].f] = this.kijk(M[k].f); });
    for (const f in C) for (const c of C[f]) v['g_' + f + '_' + c.k] = { aan: String(s.wie === c.k), kies: () => this.setState({ wie: s.wie === c.k ? '' : c.k }) };
    return v;
  }
}`,
};
