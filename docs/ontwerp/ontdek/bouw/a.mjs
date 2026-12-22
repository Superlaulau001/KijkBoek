// A: Maker van de week. Eén iemand krijgt de hele pagina.
import { t, W, wortel, tabbalk, kop, KN, img, als, knop, link, kijk, KIJKLOGICA, blob, lijntje } from './blokken.mjs'; import { MAKERS, HUIZEN, KLASDATA, DAGEN } from './data.mjs'; import { KLAS } from '../teken/mensen.mjs';
const y = MAKERS.yara, h = HUIZEN.was, KH = 372;
const vraag = (v, a, extra = '') => `<div style="display:flex;gap:16px;padding:15px 0;border-top:1px solid ${t.lijn}"><div style="flex:1;min-width:0"><h3 style="margin:0;font-weight:500;font-size:17px;line-height:1.3;color:${t.zacht}">${v}</h3><p style="${W}margin:5px 0 0;font-size:19px;line-height:1.42">${a}</p></div>${extra}</div>`;
export const A = {
  naam: 'Ontdek-A', titel: 'A Maker van de week', extra: `.gezicht{border-radius:50%}\n`,
  html: () => wortel(`<main style="padding:0 20px 36px;overflow:hidden">
<section aria-label="${y.naam}" style="position:relative;aspect-ratio:390/580;margin:0 -20px;overflow:hidden;background:#FF8A5C">${img('m-omslag', 'width:100%;height:100%;object-position:50% 100%;', `Portret van ${y.naam} met een kroket in de hand`)}
<div style="position:absolute;left:20px;right:20px;top:13px;display:flex;align-items:baseline;justify-content:space-between;gap:12px;color:#050A2E"><h1 style="margin:0;font-weight:600;font-size:22px;line-height:1.2;letter-spacing:-.01em">Maker van de week</h1><span style="font-size:16px;font-weight:500">nog 5 dagen</span></div>
<p style="position:absolute;left:17px;bottom:12px;margin:0;font-weight:600;font-size:86px;line-height:.86;letter-spacing:-.04em;color:#FFFFFF">${y.v}<br>${y.a}</p></section>
<p style="${W}margin:24px 0 0;font-size:24px;line-height:1.36">${y.zegt}</p>
<p style="margin:12px 0 0;color:${t.zacht}">Yara is ${y.oud}, komt uit ${y.plaats} en maakte deze eerste film naast een baan bij de bakker.</p>
${img('n-' + y.film, `width:100%;height:auto;aspect-ratio:16/9;margin-top:26px;border-radius:8px;`, 'Beeld uit Frituur')}
<div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-top:14px"><h2 style="margin:0;font-weight:600;font-size:34px;line-height:1.05;letter-spacing:-.02em">${y.titel}</h2><span style="color:${t.zacht}">${y.min} minuten</span></div>
<p style="margin:7px 0 0;font-size:18px">${y.zin}</p>
<div style="display:flex;gap:8px;margin-top:16px">${kijk('film', KN(1) + 'flex:1;')}${knop(KN() + 'flex:1;padding:0 10px;', 'Kijk op Yara’s site')}</div>
${kop('Zie hem in een filmhuis', { m: '36px 0 11px' })}
${img('s-was', 'width:100%;height:276px;object-position:50% 88%;border-radius:8px;', 'De Wasserette, een filmhuis in een oude wasserette')}
<div style="display:flex;align-items:flex-start;gap:16px;margin-top:14px"><p style="flex:none;width:62px;margin:0;text-align:center;line-height:1"><b style="display:block;font-weight:600;font-size:44px;letter-spacing:-.03em">${h.nr}</b><span style="display:block;margin-top:4px;font-size:15px;color:${t.zacht}">${h.maand}</span></p><div style="flex:1;min-width:0"><h3 style="margin:0;font-weight:600;font-size:20px;line-height:1.2">${h.naam}, ${h.plaats}</h3><p style="margin:5px 0 0">Woensdag om ${h.tijd} uur. Er zijn 24 stoelen, tussen de wasmachines. Yara is erbij.</p>${knop(`display:inline-flex;align-items:center;min-height:44px;font-weight:500;color:${t.accent};`, 'Kaartjes bij De Wasserette')}</div></div>
${kop('Drie vragen aan Yara', { m: '26px 0 8px' })}
${vraag('Wat kostte je film?', '340 euro. Het meeste ging op aan kroketten.')}
${vraag('Wat ging er mis?', 'De afzuigkap wilde niet uit. Je hoort hem in elke scène, dus hij staat nu in de aftiteling.')}
${vraag('Welke film moeten wij zien?', 'Nachtbus 88. Daarna durfde ik ook ’s nachts te filmen.', link('Keuze-Film', 'flex:none;display:block;', img('a-bus', 'width:72px;height:108px;border-radius:5px;'), 'Nachtbus 88'))}
${kop('De klas van 2026', { m: '30px 0 3px' })}<p style="margin:0 0 13px;color:${t.zacht}">Elke maandag komt er iemand bij.</p>
<div style="position:relative;height:${KH}px;margin:0 -20px;overflow:hidden"><div style="position:absolute;left:50%;top:0;width:390px;height:${KH}px;margin-left:-195px">${img('m-klas', `width:390px;height:${KH}px;`, 'Klassenfoto van veertien nieuwe makers')}<div aria-hidden="true" style="opacity:{{ spot }};transition:opacity .2s;position:absolute;inset:0 -30px;background:radial-gradient(circle 62px at {{ kx }}px {{ ky }}px, transparent 58px, rgba(5,10,46,.6) 62px);pointer-events:none"></div>
${KLAS.map(([k, x, yy, s]) => { const m = Math.round(76 * (s / .84)); return `<button type="button" class="gezicht" onClick="{{ g_${k}.kies }}" aria-pressed="{{ g_${k}.aan }}" aria-label="${KLASDATA[k][0]}" style="position:absolute;left:${x - m / 2}px;top:${yy - m / 2 - 2}px;width:${m}px;height:${m}px"></button>` }).join('')}</div></div>
<div aria-live="polite" style="min-height:80px;margin-top:14px">${als('gekozen', `<b style="display:block;font-weight:600;font-size:20px;line-height:1.2">{{ wie }}</b><span style="display:block;margin-top:3px">{{ wat }}</span><span style="display:block;color:${t.zacht}">{{ zin }}</span>`, false)}${als('geen', `<b style="display:block;font-weight:600;font-size:20px;line-height:1.2">Veertien makers, veertien eerste films</b><span style="display:block;margin-top:3px;color:${t.zacht}">Tik op een gezicht om te zien wie het is.</span>`)}</div>
${kop('Volgende maandag jij?', { m: '26px 0 5px' })}<p style="margin:0">Heb je net je eerste film af? Stuur hem in. We bekijken alles, ook als het geluid nog niet goed is.</p>
${knop(KN() + 'width:100%;margin-top:15px;', 'Stuur je film in')}
</main>${tabbalk()}`),
  logica: () => `const KLAS = ${JSON.stringify(Object.fromEntries(KLAS.map(([k, x, yy]) => [k, { x: x + 30, y: yy, n: KLASDATA[k][0], f: KLASDATA[k][1], z: KLASDATA[k][2] }])))};
class Component extends DCLogic {
  constructor(props) { super(props); this.state = { lijst: [], wie: '' }; }
  ${KIJKLOGICA}
  renderVals() {
    const w = KLAS[this.state.wie] || KLAS.yara, gekozen = !!this.state.wie, v = { gekozen, geen: !gekozen, spot: gekozen ? 1 : 0, film: this.kijk('frituur'), kx: w.x, ky: w.y, wie: w.n, wat: 'maakte ' + w.f, zin: w.z };
    for (const k in KLAS) v['g_' + k] = { aan: String(k === this.state.wie), kies: () => this.setState({ wie: this.state.wie === k ? '' : k }) };
    return v;
  }
}`,
};
