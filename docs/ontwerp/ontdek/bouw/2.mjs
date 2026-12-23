// 2: De studio. Je loopt langs zeven sets; waar je staat gaan de lampen aan en is de crew aan het werk. Eerst een mens, dan pas de film.
import { t, W, wortel, tabbalk, kop, KN, img, als, knop, KIJKLOGICA, blob, lijntje, rond } from './blokken.mjs'; import { MAKERS } from './data.mjs'; import { CREW, NAAM, ROEP, PLEK, VOLG, MAKERVAN } from './crew.mjs'; import { L, R, knoppen, gezichten, spotje, crewData, OVER, extra } from './samen.mjs'; import { RIJ, VAK, MARGE, SH, HOOFD } from '../teken/studio.mjs';
const ALLE = [...RIJ, 'leeg'], BR = MARGE * 2 + ALLE.length * VAK, FBOVEN = 78, FHOOG = 452, voor = y => y > 330;
/** Tikvlak op een heel figuur: de voorste rij tot de voeten, de achterste rij tot waar de voorste begint. */
const figuur = (f, i) => HOOFD[f].map(([w, x, y, laag]) => `<button type="button" class="fig" onClick="{{ g_${f}_${w}.kies }}" aria-label="${NAAM[w]}" style="position:absolute;left:${MARGE + i * VAK + x - 25}px;top:${laag ? y - 22 : y - 28}px;width:50px;height:${laag ? 56 : voor(y) ? 130 : 88}px"></button>`).join('');
const pijl = (doe, p, label) => knop(`display:grid;place-items:center;flex:none;width:46px;height:46px;border-radius:50%;background:${t.vlak2};opacity:{{ ${doe}_zicht }};`, lijntje(p, 23, 2.4), { doe, label });
const pijlen = `<div style="display:flex;gap:8px">${pijl('vorige', L, 'Vorige set')}${pijl('volgende', R, 'Volgende set')}</div>`;
const film = f => { const m = MAKERS[MAKERVAN[f]]; return als('is_' + f, `<div style="display:flex;align-items:flex-start;gap:12px;margin-top:20px;padding-top:18px;border-top:1px solid ${t.lijn}"><div style="flex:1;min-width:0"><h2 style="margin:0;font-weight:600;font-size:${m.titel.length > 18 ? 28 : m.titel.length > 14 ? 30 : 34}px;line-height:1.05;letter-spacing:-.02em">${m.titel}</h2><p style="margin:5px 0 0;color:${t.zacht}">${m.min} minuten, van ${m.naam}</p></div>${pijlen}</div><p style="margin:12px 0 0;font-size:18px">${m.zin}</p>${knoppen(m)}`, f === RIJ[0]) };
const foto = f => als('is_' + f, `<div style="position:relative;aspect-ratio:${390}/${FHOOG};margin:0 -20px;overflow:hidden;container-type:inline-size"><img src="${blob('c-' + f)}" alt="Crewfoto van ${MAKERS[MAKERVAN[f]].titel}" style="position:absolute;left:0;top:${(-FBOVEN / FHOOG * 100).toFixed(2)}%;width:100%;height:auto">${spotje()}${gezichten(f, (f, w) => `g_${f}_${w}`, { boven: FBOVEN, hoog: FHOOG })}</div>`, f === RIJ[0]);
export const TWEE = {
  naam: 'Ontdek-2', titel: '2 De studio', extra: `${extra}.fig{border-radius:14px}.lamp{position:absolute;top:0;height:${SH}px;width:${VAK + 80}px;transition:opacity .45s;-webkit-mask-image:linear-gradient(90deg,transparent,#000 40px,#000 ${VAK + 40}px,transparent);mask-image:linear-gradient(90deg,transparent,#000 40px,#000 ${VAK + 40}px,transparent);pointer-events:none}\n`,
  html: () => wortel(`<main style="padding:0 20px 36px;overflow:hidden">
<section aria-label="De studio" style="position:relative;margin:0 -20px"><div style="position:absolute;z-index:2;left:20px;right:20px;top:13px;pointer-events:none"><h1 style="margin:0;font-weight:600;font-size:28px;line-height:1.1;letter-spacing:-.02em">Kom kijken op de set</h1><p style="margin:3px 0 0;color:#C3CDF8">Zeven nieuwe makers, en iedereen die hielp</p></div>
<div class="rol" id="studio" onScroll="{{ rolt }}" onTouchStart="{{ pak }}" onWheel="{{ pak }}" style="overflow-x:auto;overflow-y:hidden;height:${SH}px"><div style="position:relative;width:${BR}px;height:${SH}px"><img src="${blob('t-uit')}" alt="" style="display:block;width:${BR}px;height:${SH}px">
${ALLE.map((k, i) => `<img class="lamp" src="${blob('t-' + k)}" alt="" style="left:${MARGE + i * VAK - 40}px;opacity:{{ licht_${k} }}">`).join('')}
${RIJ.map(figuur).join('\n')}<button type="button" class="fig" onClick="{{ ga_leeg }}" aria-label="Lege set, hier komt jouw film" style="position:absolute;left:${MARGE + 7 * VAK + 14}px;top:140px;width:302px;height:350px"></button>
${als('naam', `<div aria-hidden="true" style="position:absolute;left:{{ lx }};top:{{ ly }};transform:translate(-50%,-100%);pointer-events:none"><span style="display:block;padding:3px 11px 4px;border-radius:7px;background:${t.tekst};color:${t.bg};font-weight:600;font-size:17px;line-height:1.3;white-space:nowrap">{{ w.v }}</span><span style="display:block;width:0;height:0;margin:-1px auto 0;border:7px solid transparent;border-top-color:${t.tekst};border-bottom:0"></span></div>`)}</div></div></section>
<section aria-live="polite" style="padding-top:18px">${als('naam', `<div style="display:flex;align-items:center;gap:15px">${Object.keys(NAAM).map(k => als('w_' + k, rond(k, 76), k === MAKERVAN[RIJ[0]])).join('')}<div style="min-width:0"><p style="margin:0;font-weight:600;font-size:26px;line-height:1.1;letter-spacing:-.015em">{{ w.n }}</p><p style="margin:4px 0 0;color:${t.zacht}">{{ w.wat }}</p></div></div>${VOLG.map(k => als('zegt_' + k, `<p style="${W}margin:14px 0 0;font-size:20px;line-height:1.42">${MAKERS[k].zegt}</p>`, k === MAKERVAN[RIJ[0]])).join('')}${als('helpt', `<p style="margin:14px 0 0;font-size:19px;line-height:1.42">{{ w.z }}</p>`, false)}`)}
${als('is_leeg', `<div style="display:flex;align-items:flex-start;gap:12px"><h2 style="flex:1;margin:0;font-weight:600;font-size:34px;line-height:1.05;letter-spacing:-.02em">Hier is nog plek</h2>${pijlen}</div><p style="margin:12px 0 0;font-size:18px">Heb je net je eerste film af? Stuur hem in, met een foto van iedereen die meedeed. Dan bouwen we er een set omheen.</p>${knop(KN(1) + 'width:100%;margin-top:18px;', 'Stuur je film in')}`, false)}</section>
${RIJ.map(film).join('')}
${als('naam', `${kop('En toen moest iedereen op de foto', { m: '36px 0 12px' })}${RIJ.map(foto).join('')}<p style="min-height:72px;margin:13px 0 0;font-size:18px"><b style="display:block;font-weight:600;font-size:20px;line-height:1.25">{{ w.n }} {{ w.w }}</b><span style="color:${t.zacht}">{{ w.tip }}</span></p>`)}
${kop('Op welke set wil je kijken?', { m: '34px 0 4px' })}
<ul style="margin:0;padding:0;list-style:none">${RIJ.map((f, i) => { const m = MAKERS[MAKERVAN[f]]; return `<li>${knop(`display:flex;align-items:center;gap:14px;box-sizing:border-box;width:100%;min-height:80px;padding:10px 0;${i ? `border-top:1px solid ${t.lijn};` : ''}`, `${rond(MAKERVAN[f], 58)}<span style="flex:1;min-width:0"><b style="display:block;font-weight:500;font-size:19px;line-height:1.2">${m.naam}</b><span style="display:block;margin-top:2px;font-size:16px;color:${t.zacht}">${m.titel}</span></span>${img('n-' + f, 'flex:none;width:92px;height:56px;border-radius:5px;')}`, { doe: 'top_' + f })}</li>` }).join('')}</ul>
<p style="margin:26px 0 0;font-size:18px">Zelf een film gemaakt? De achtste set staat klaar.</p>${knop(KN() + 'width:100%;margin-top:15px;', 'Stuur je film in')}
</main>${tabbalk()}`),
  logica: () => `const RIJ = ${JSON.stringify(ALLE)}, MAKER = ${JSON.stringify(MAKERVAN)}, C = ${JSON.stringify(crewData(FBOVEN, FHOOG))}, OVER = ${JSON.stringify(Object.fromEntries(VOLG.map(k => [k, `${MAKERS[k].oud}, uit ${MAKERS[k].plaats}`])))};
const H = ${JSON.stringify(Object.fromEntries(RIJ.map(f => [f, Object.fromEntries(HOOFD[f].map(([w, x, y, laag]) => [w, [x, laag ? y - 22 : y - 29]]))])))}, WIE = ${JSON.stringify(Object.keys(NAAM))};
class Component extends DCLogic {
  constructor(props) { super(props); this.state = { lijst: [], plek: 0, wie: '' }; this.doel = null; }
  ${KIJKLOGICA}
  naar(i, wie, boven) {
    i = Math.max(0, Math.min(RIJ.length - 1, i));
    const s = document.getElementById('studio'), zacht = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    this.setState({ plek: i, wie: wie || '' });
    if (s) { const links = i * ${VAK} + ${MARGE + VAK / 2} - s.clientWidth / 2; if (Math.abs(s.scrollLeft - Math.max(0, links)) > 2) { this.doel = i; s.scrollTo({ left: links, behavior: zacht }); } }
    if (boven) window.scrollTo({ top: 0, behavior: zacht });
  }
  renderVals() {
    const s = this.state, p = s.plek, f = RIJ[p], leeg = f === 'leeg', wie = s.wie || MAKER[f], c = leeg ? null : C[f].find(x => x.k === wie), maker = !leeg && wie === MAKER[f];
    const v = { naam: !leeg, helpt: !leeg && !maker, w: c ? { n: c.n, v: c.v, w: c.w, z: c.z, wat: maker ? OVER[wie] : c.w[0].toUpperCase() + c.w.slice(1), tip: maker && !s.wie ? 'Tik op een gezicht om te zien wat diegene deed.' : c.z } : { n: '', v: '', w: '', z: '', wat: '', tip: '' },
      lx: leeg ? '0px' : ${MARGE} + p * ${VAK} + H[f][wie][0] + 'px', ly: leeg ? '0px' : H[f][wie][1] + 'px', spot: c && s.wie ? { aan: 1, x: c.x, y: c.y, r: c.r } : { aan: 0, x: '50%', y: '50%', r: '12cqw' },
      pak: () => { this.doel = null; }, ga_leeg: () => this.naar(RIJ.length - 1),
      rolt: e => { const q = e.currentTarget, i = Math.max(0, Math.min(RIJ.length - 1, Math.round((q.scrollLeft + q.clientWidth / 2 - ${MARGE + VAK / 2}) / ${VAK}))); if (this.doel != null) { if (i === this.doel) this.doel = null; return; } if (i !== this.state.plek) this.setState({ plek: i, wie: '' }); },
      vorige: () => this.naar(p - 1), volgende: () => this.naar(p + 1), vorige_zicht: p ? 1 : .35, volgende_zicht: p < RIJ.length - 1 ? 1 : .35 };
    RIJ.forEach((k, i) => { v['is_' + k] = i === p; v['licht_' + k] = i === p ? 1 : 0; v['top_' + k] = () => this.naar(i, '', true); if (C[k]) { v['f_' + k] = this.kijk(k); v['zegt_' + MAKER[k]] = i === p && maker; for (const x of C[k]) v['g_' + k + '_' + x.k] = { aan: String(i === p && s.wie === x.k), kies: () => this.naar(i, x.k) }; } });
    for (const k of WIE) v['w_' + k] = !leeg && k === wie;
    return v;
  }
}`,
};
