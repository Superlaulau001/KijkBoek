// 3: Eén nacht. Elke week vertelt één maker zijn draaidag van uur tot uur. De maan is een klok die met je mee loopt, tot de zon opkomt.
import { t, W, wortel, tabbalk, kop, KN, img, als, knop, KIJKLOGICA, blob, rond } from './blokken.mjs'; import { MAKERS } from './data.mjs'; import { MAKERVAN } from './crew.mjs'; import { knoppen, gezichten, spotje, crewData, extra } from './samen.mjs'; import { NACHT } from '../teken/nacht.mjs';
const y = MAKERS.yara, FBOVEN = 78, FHOOG = 452;
const pl = (k, b, css = '') => `<img src="${blob('x-' + k)}" alt="" width="${b}" height="${Math.round(b * NACHT[k].h / NACHT[k].w)}" style="display:block;flex:none;width:${b}px;height:auto;${css}">`;
const tijd = (u, s, css = '') => `<div style="min-width:0;${css}"><h2 style="margin:0;font-weight:600;font-size:40px;line-height:1;letter-spacing:-.03em;font-variant-numeric:tabular-nums">${u}</h2><p style="margin:7px 0 0;font-size:18px;line-height:1.38">${s}</p></div>`;
const moment = (min, inh, css) => `<section class="uur" data-min="${min}" style="position:relative;${css}">${inh}</section>`;
const LIJST = [['bo', 'Eén uur per avond, dan kwam de zee'], ['teun', 'Zes uur wachten met een koe'], ['ravi', 'Een lift van karton en drie taarten'], ['fleur', 'Vier avonden, tot het licht uitging'], ['ayla', 'Een week kamperen in de voortuin'], ['kofi', 'Drie maanden lijmen in de keuken']];
export const DRIE = {
  naam: 'Ontdek-3', titel: '3 Eén nacht', extra,
  html: () => wortel(`<main style="padding:0 20px 36px">
<div id="nacht" style="position:relative;margin:0 -20px;padding:0 20px;background:linear-gradient(${t.bg} 0,#0A1246 500px,${t.bg} 1000px,${t.bg} 60%,#17185C 71%,#352A7C 81%,#5C3789 89%,#7C4391 93.200%,#E4708C 97%,#FF9A6B 99%)">
<div aria-hidden="true" style="position:sticky;top:12px;z-index:4;height:0"><svg viewBox="-40 -40 80 80" width="80" height="80" style="position:absolute;right:-8px;top:0;display:block;overflow:visible"><circle r="37" fill="{{ gloed }}" opacity=".22"></circle><circle r="31" fill="{{ maan }}"></circle><g fill="#0B1450" opacity=".1"><circle cx="-13" cy="11" r="5.500"></circle><circle cx="13" cy="-14" r="4"></circle><circle cx="14" cy="13" r="7"></circle><circle cx="-14" cy="-10" r="3"></circle></g><g stroke="#0B1450" stroke-width="2.600" stroke-linecap="round"><path d="M0-27v3M0 24v3M-27 0h3M24 0h3"></path></g><g transform="rotate({{ uur }})"><path d="M0 3v-15" stroke="#0B1450" stroke-width="4.600" stroke-linecap="round"></path></g><g transform="rotate({{ minuut }})"><path d="M0 4v-25" stroke="#0B1450" stroke-width="3" stroke-linecap="round"></path></g><circle r="2.600" fill="#E4483A"></circle></svg></div>
<header style="position:relative;aspect-ratio:390/470;margin:0 -20px"><img src="${blob('x-begin')}" alt="Snackbar De Hoek in een donkere straat. De crew laadt een busje uit." style="display:block;width:100%;height:100%"><div style="position:absolute;left:20px;right:96px;top:16px"><h1 style="margin:0;font-weight:600;font-size:46px;line-height:.96;letter-spacing:-.035em">Eén nacht in de snackbar</h1></div><p style="position:absolute;left:20px;right:60px;top:118px;margin:0;font-size:18px">Zo maakte Yara Boumans haar eerste film, met zes anderen en 340 euro.</p></header>
${moment(0, `${tijd('22.00', 'Yara krijgt de sleutel. Om vijf uur moet hij terug zijn.', 'flex:1;padding-bottom:30px')}${pl('sleutel', 172, 'margin-right:-12px')}`, 'display:flex;align-items:flex-end;gap:8px;padding-top:44px')}
${moment(70, `${pl('lamp', 214, 'margin-left:-16px')}${tijd('23.10', 'Selma hangt de lamp op. Eén bouwlamp, meer is er niet.', 'flex:1;margin-left:-18px;padding-top:104px')}`, 'display:flex;align-items:flex-start;margin-top:0')}
${moment(120, `${tijd('00.00', 'Idris begint met bakken. Er zijn honderd kroketten nodig. Het worden er 212.', 'max-width:276px')}${pl('vet', 292, 'margin:10px auto 0')}`, 'margin-top:58px')}
${moment(200, `${tijd('01.20', 'Kofi klimt met de camera in de vriezer. Voor één beeld. Hij zit er twintig minuten in.', 'flex:1;padding-bottom:26px')}${pl('vriezer', 200, 'margin-right:-16px')}`, 'display:flex;align-items:flex-end;gap:8px;margin-top:58px')}
${moment(285, `${pl('kap', 256, 'margin-left:-20px')}${tijd('02.45', 'Bo hoort iets zoemen. De afzuigkap kan niet uit. Nu staat hij in de aftiteling.', 'position:absolute;left:150px;right:0;top:176px')}`, 'margin-top:62px')}
${moment(360, `${tijd('04.00', 'Noud heeft in de hele film één woord. De twaalfde keer is raak.', 'max-width:276px')}<div style="position:relative;margin:44px -10px 0"><p style="position:absolute;left:8px;top:-26px;z-index:1;margin:0;padding:7px 15px 9px;border-radius:9px;background:${t.tekst};color:${t.bg};${W}font-size:24px;line-height:1.2">Mayonaise.<span aria-hidden="true" style="position:absolute;left:62px;bottom:-9px;border:10px solid transparent;border-top-color:${t.tekst};border-bottom:0"></span></p>${pl('mayo', 350, 'width:100%;padding-top:30px')}</div>`, 'margin-top:66px')}
${moment(450, tijd('05.30', 'De sleutel had al terug moeten zijn, en de eerste klant staat voor de deur. Gauw nog samen op de foto.', 'max-width:282px'), 'padding:64px 0 236px')}
<img src="${blob('x-daken')}" alt="" style="position:absolute;left:0;bottom:-1px;display:block;width:100%;height:auto">
</div>
<div style="position:relative;aspect-ratio:390/${FHOOG};margin:-52px -20px 0;overflow:hidden;container-type:inline-size"><img src="${blob('c-frituur')}" alt="Crewfoto van Frituur, om half zes in de ochtend" style="position:absolute;left:0;top:${(-FBOVEN / FHOOG * 100).toFixed(2)}%;width:100%;height:auto">${spotje()}${gezichten('frituur', (f, w) => 'g_' + w, { boven: FBOVEN, hoog: FHOOG })}</div>
<div aria-live="polite" style="min-height:92px;margin-top:16px">${als('niemand', `<p style="margin:0;font-weight:600;font-size:24px;line-height:1.15;letter-spacing:-.01em">Wie deden er mee?</p><p style="margin:5px 0 0;font-size:18px">Tik op een gezicht, dan zie je het.</p>`)}${als('iemand', `<p style="margin:0;font-weight:600;font-size:24px;line-height:1.15;letter-spacing:-.01em">{{ w.n }}</p><p style="margin:5px 0 0;font-size:18px"><b style="font-weight:600">{{ w.wat }}</b> {{ w.z }}</p>`, false)}</div>
${kop('Eén nacht werk, veertien minuten film', { m: '28px 0 12px', f: 24 })}
${img('n-frituur', 'width:100%;aspect-ratio:16/9;border-radius:8px;', 'Beeld uit Frituur')}<h3 style="margin:14px 0 0;font-weight:600;font-size:34px;line-height:1.05;letter-spacing:-.02em">${y.titel}</h3><p style="margin:7px 0 0;font-size:18px">${y.zin}</p>${knoppen(y)}
${kop('Zo maakten zij hun film', { m: '38px 0 4px', f: 24 })}
<ul style="margin:0;padding:0;list-style:none">${LIJST.map(([k, s], i) => { const m = MAKERS[k]; return `<li>${knop(`display:flex;align-items:center;gap:15px;box-sizing:border-box;width:100%;min-height:104px;padding:12px 0;${i ? `border-top:1px solid ${t.lijn};` : ''}`, `<span style="position:relative;flex:none;display:block">${img('n-' + m.film, 'width:128px;height:78px;border-radius:6px;')}${rond(k, 44, `position:absolute;right:-9px;bottom:-9px;box-shadow:0 0 0 3px ${t.bg};`)}</span><span style="flex:1;min-width:0"><b style="display:block;font-weight:500;font-size:19px;line-height:1.24">${s}</b><span style="display:block;margin-top:3px;font-size:16px;color:${t.zacht}">${m.naam}</span></span>`)}</li>` }).join('')}</ul>
${kop('En jouw draaidag?', { m: '30px 0 5px', f: 24 })}<p style="margin:0;font-size:18px">Maak onderweg een paar foto’s en schrijf de tijd erbij. Wij zetten je dag achter elkaar.</p>${knop(KN() + 'width:100%;margin-top:15px;', 'Stuur je film in')}
</main>${tabbalk()}`),
  logica: () => `const CREW = ${JSON.stringify(crewData(FBOVEN, FHOOG).frituur)};
const meng = (a, b, d) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - d) + parseInt(b.slice(i, i + 2), 16) * d).toString(16).padStart(2, '0')).join('');
class Component extends DCLogic {
  constructor(props) { super(props); this.state = { lijst: [], wie: '', min: 0 }; this.kijkt = false; this.meet = this.meet.bind(this); }
  ${KIJKLOGICA}
  componentDidMount() { document.addEventListener('scroll', this.meet, { passive: true, capture: true }); window.addEventListener('resize', this.meet); this.meet(); }
  componentWillUnmount() { document.removeEventListener('scroll', this.meet, { capture: true }); window.removeEventListener('resize', this.meet); }
  /* De klok loopt mee met wat je leest: tussen twee momenten telt hij gewoon door. */
  meet() {
    if (this.kijkt) return; this.kijkt = true;
    requestAnimationFrame(() => { this.kijkt = false;
      const u = [...document.querySelectorAll('.uur')]; if (!u.length) return;
      const past = document.documentElement.scrollHeight <= innerHeight + 4, stil = matchMedia('(prefers-reduced-motion: reduce)').matches, lijn = innerHeight * .5, p = u.map(e => [e.getBoundingClientRect().top + 60, +e.dataset.min]); let min = 0;
      if (!past) p.forEach(([y, m], i) => { if (lijn < y) return; const n = p[i + 1]; min = !n || stil ? m : m + Math.min(1, (lijn - y) / (n[0] - y)) * (n[1] - m); });
      min = Math.round(min); if (min !== this.state.min) this.setState({ min }); });
  }
  renderVals() {
    const s = this.state, w = CREW.find(c => c.k === s.wie), d = Math.max(0, Math.min(1, (s.min - 340) / 110)), v = { uur: 300 + s.min * .5, minuut: s.min * 6, maan: meng('#FFF3D1', '#FFB04A', d), gloed: meng('#FFF3D1', '#FF8A3C', d), f_frituur: this.kijk('frituur'), niemand: !w, iemand: !!w, w: w ? { n: w.n, wat: w.w[0].toUpperCase() + w.w.slice(1) + '.', z: w.z } : { n: '', wat: '', z: '' }, spot: w ? { aan: 1, x: w.x, y: w.y, r: w.r } : { aan: 0, x: '50%', y: '50%', r: '12cqw' } };
    for (const c of CREW) v['g_' + c.k] = { aan: String(s.wie === c.k), kies: () => this.setState({ wie: s.wie === c.k ? '' : c.k }) };
    return v;
  }
}`,
};
