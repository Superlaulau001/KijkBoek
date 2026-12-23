// 5: Via via. Nieuwe makers helpen bij elkaars films. Via iemand op de crewfoto kom je bij de volgende film, en zo verder.
import { t, wortel, tabbalk, KN, img, als, knop, kijk, KIJKLOGICA, blob, rond } from './blokken.mjs'; import { MAKERS } from './data.mjs'; import { NAAM, VOLG, MAKERVAN, FILMVAN } from './crew.mjs'; import { crewData, FILMS, extra } from './samen.mjs';
const BOVEN = 74, HOOG = 450, MAX = 5;
/** Lege crewfoto: stippellijnen waar mensen kunnen staan. */
const leeg = (() => { const m = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-62 120c0-52 24-74 62-74s62 22 62 74" fill="${t.bg}"></path><circle r="36" fill="${t.bg}"></circle></g>`; return `<svg viewBox="0 0 390 232" aria-hidden="true" style="display:block;width:100%;height:auto"><g stroke="${t.jij}" stroke-width="2.400" stroke-dasharray="7 7" stroke-linecap="round">${m(64, 74, .86)}${m(326, 74, .86)}${m(152, 58, .86)}${m(240, 58, .86)}${m(108, 132, .95)}${m(284, 132, .95)}${m(196, 122, 1.120)}</g></svg>` })();
export const VIJF = {
  naam: 'Ontdek-5', titel: '5 Via via', extra,
  html: () => wortel(`<main style="padding:0 20px 36px;overflow:hidden">
<h1 style="margin:16px 0 0;font-weight:600;font-size:52px;line-height:1;letter-spacing:-.04em">Via via</h1><p style="margin:9px 0 26px;font-size:19px;line-height:1.38">Nieuwe makers helpen bij elkaars films. Tik op iemand, en je komt bij de volgende.</p>
<sc-for list="{{ keten }}" as="s" hint-placeholder-count="1"><section aria-label="{{ s.t }}">
<div style="display:flex;align-items:center;gap:12px"><div style="flex:1;min-width:0"><h2 style="margin:0;font-weight:600;font-size:{{ s.maat }};line-height:1.05;letter-spacing:-.025em">{{ s.t }}</h2><p style="margin:4px 0 0;color:${t.zacht}">van {{ s.van }}, {{ s.min }} minuten</p></div>${kijk('s.kijk', `display:grid;place-items:center;flex:none;width:50px;height:50px;border-radius:50%;background:${t.vlak2};color:${t.accent};`, { kaal: 1, m: 25, label: '{{ s.kijkop }}' })}</div><div style="display:flex;align-items:center;gap:14px;margin-top:12px">${FILMS.map(f => `<sc-if value="{{ s.is.${f} }}" hint-placeholder-val="{{ ${f === 'frituur'} }}">${img('n-' + f, 'flex:none;width:122px;height:69px;border-radius:5px;', 'Beeld uit ' + MAKERS[MAKERVAN[f]].titel)}</sc-if>`).join('')}<p style="flex:1;min-width:0;margin:0;font-size:17px;line-height:1.34">{{ s.zin }}</p></div>
<div style="position:relative;aspect-ratio:390/${HOOG};margin:14px -20px 0;overflow:hidden;container-type:inline-size">${FILMS.map(f => `<sc-if value="{{ s.is.${f} }}" hint-placeholder-val="{{ ${f === 'frituur'} }}"><img src="${blob('c-' + f)}" alt="Crewfoto van ${MAKERS[MAKERVAN[f]].titel}" style="position:absolute;left:0;top:${(-BOVEN / HOOG * 100).toFixed(2)}%;width:100%;height:auto"></sc-if>`).join('')}
<sc-for list="{{ s.g }}" as="g" hint-placeholder-count="0"><button type="button" class="gezicht" onClick="{{ g.kies }}" aria-pressed="{{ g.aan }}" aria-label="{{ g.n }}" style="position:absolute;left:{{ g.l }};top:{{ g.b }};width:{{ g.m }};aspect-ratio:1;box-shadow:{{ g.ring }}"></button></sc-for>
<sc-for list="{{ s.naam }}" as="q" hint-placeholder-count="0"><span aria-hidden="true" style="position:absolute;left:{{ q.x }};top:{{ q.y }};transform:translate(-50%,-45%);padding:2px 11px 4px;border-radius:7px;background:{{ q.vlak }};color:${t.bg};font-weight:600;font-size:17px;line-height:1.3;white-space:nowrap;pointer-events:none">{{ q.n }}</span></sc-for></div>
<div style="display:flex;align-items:stretch;gap:16px"><div aria-hidden="true" style="flex:none;display:flex;flex-direction:column;align-items:center;width:84px"><span style="width:4px;height:22px;background:${t.tekst}"></span><span style="border-radius:50%;box-shadow:0 0 0 4px ${t.tekst}">${Object.keys(NAAM).map(k => `<sc-if value="{{ s.wie.${k} }}" hint-placeholder-val="{{ ${k === 'bo'} }}">${rond(k, 78)}</sc-if>`).join('')}</span>${als('s.door', `<span style="flex:1;width:4px;min-height:26px;margin-top:4px;background:${t.tekst}"></span>`)}</div>
<div aria-live="polite" style="flex:1;min-width:0;min-height:104px;padding:24px 0 22px"><p style="margin:0;font-size:18px;line-height:1.38"><b style="font-weight:600">{{ s.p }}</b> {{ s.z }}</p><p style="margin:7px 0 0;font-size:18px;line-height:1.38;color:${t.zacht}">{{ s.dan }}</p></div></div></section></sc-for>
<section style="padding-top:14px">${leeg}<h2 style="margin:20px 0 0;font-weight:600;font-size:34px;line-height:1.05;letter-spacing:-.025em">En jij?</h2><p style="margin:8px 0 0;font-size:18px">Heb je net je eerste film af? Stuur hem in, met iedereen op de foto. Dan vinden ze jou ook via via.</p>${knop(KN() + 'width:100%;margin-top:16px;', 'Stuur je film in')}</section>
</main>${tabbalk()}`),
  logica: () => `const C = ${JSON.stringify(crewData(BOVEN, HOOG))}, MAKER = ${JSON.stringify(MAKERVAN)}, EIGEN = ${JSON.stringify(FILMVAN)}, EERST = { frituur: 'bo', zee: 'teun', groen: 'ravi', lift: 'ayla', caravan: 'sem', karton: 'fleur', gras: 'yara' };
const F = ${JSON.stringify(Object.fromEntries(VOLG.map(k => { const m = MAKERS[k]; return [m.film, { t: m.titel, van: m.naam, min: m.min, zin: m.zin, maat: m.titel.length > 18 ? '28px' : '34px' }] })))};
class Component extends DCLogic {
  constructor(props) { super(props); this.state = { lijst: [], pad: [] }; }
  ${KIJKLOGICA}
  /* Waar brengt deze persoon je naartoe? Eerst de eigen film, anders een andere film waar diegene aan meewerkte. */
  naar(k, gezien) { if (EIGEN[k] && !gezien.includes(EIGEN[k])) return EIGEN[k]; return Object.keys(C).find(f => !gezien.includes(f) && C[f].some(c => c.k === k)) || null; }
  keten() {
    const uit = [], gezien = []; let f = 'frituur';
    while (f && uit.length < ${MAX}) { gezien.push(f); const mag = [this.state.pad[uit.length], EERST[f], ...C[f].map(c => c.k)], k = mag.find((k, i) => k && C[f].some(c => c.k === k) && (i === 0 || this.naar(k, gezien))) || MAKER[f], n = this.naar(k, gezien); uit.push({ f, k, n }); f = n; }
    return uit;
  }
  renderVals() {
    const rij = this.keten();
    return { keten: rij.map(({ f, k, n }, i) => {
      const c = C[f].find(x => x.k === k), vorig = i ? rij[i - 1].k : '', laatste = i === rij.length - 1, meer = Object.keys(C).filter(g => C[g].some(x => x.k === k)).length > 1, r = x => parseFloat(x.r) * .92, is = {}, wie = {};
      is[f] = true; wie[k] = true;
      return { ...F[f], is, wie, door: !laatste, p: c.n + ' ' + c.w + '.', z: c.z, kijk: this.kijk(f), kijkop: F[f].t + ' op je kijklijst',
        dan: n && !laatste ? (EIGEN[k] === n ? c.v + ' maakte zelf ook een film. Deze:' : c.v + ' deed ook mee aan deze film:') : n ? 'Zo kun je nog wel even doorgaan.' : meer ? 'Meer films met ' + c.v + ' zijn er nog niet. Tik op iemand anders.' : c.v + ' deed alleen hieraan mee. Tik op iemand anders om verder te gaan.',
        g: C[f].map(x => ({ n: x.n, aan: String(x.k === k), l: (parseFloat(x.x) - r(x)) + '%', b: 'calc(' + x.y + ' - ' + r(x) + 'cqw)', m: 2 * r(x) + '%', ring: x.k === k ? '0 0 0 5px ${t.tekst}' : x.k === vorig ? '0 0 0 5px ${t.accent}' : 'none', kies: () => this.setState({ pad: [...rij.slice(0, i).map(y => y.k), x.k] }) })),
        naam: C[f].filter(x => x.k === k || x.k === vorig).map(x => ({ n: x.v, x: x.x, y: 'calc(' + x.y + ' + ' + r(x) + 'cqw)', vlak: x.k === k ? '${t.tekst}' : '${t.accent}' })) };
    }) };
  }
}`,
};
