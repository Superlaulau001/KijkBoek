// B: De straat. Je loopt langs zes filmhuizen; waar je voor staat, gaat het licht aan.
import { t, W, wortel, tabbalk, kop, KN, img, als, knop, kijk, KIJKLOGICA, blob, lijntje, rond, schuif } from './blokken.mjs'; import { MAKERS, HUIZEN, DAGEN } from './data.mjs';
const VAK = 300, M = 45, H = 530, ks = Object.keys(HUIZEN), alle = [...ks, 'leeg'], BR = M * 2 + alle.length * VAK;
const L = '<path d="m15 5-7 7 7 7"></path>', R = '<path d="m9 5 7 7-7 7"></path>';
const volgorde = [...ks].sort((a, b) => (HUIZEN[a].maand === 'januari') - (HUIZEN[b].maand === 'januari') || HUIZEN[a].nr - HUIZEN[b].nr);
const info = k => { const h = HUIZEN[k], m = MAKERS[h.maker]; return als('is_' + k, `<div style="display:flex;align-items:flex-start;gap:8px"><div style="flex:1;min-width:0"><h2 style="margin:0;font-weight:600;font-size:34px;line-height:1.05;letter-spacing:-.02em">${h.naam}</h2><p style="margin:4px 0 0;color:${t.zacht}">${h.plaats}, ${h.stoelen}</p></div>${pijlen}</div>
<p style="margin:12px 0 0;font-size:18px">${h.zin}</p>
<div style="position:relative;margin-top:20px">${img('n-' + m.film, 'width:100%;aspect-ratio:16/9;border-radius:8px;', 'Beeld uit ' + m.titel)}${rond(h.maker, 76, `position:absolute;right:14px;bottom:-30px;box-shadow:0 0 0 4px ${t.bg};`)}</div>
<h3 style="margin:14px 100px 0 0;font-weight:600;font-size:24px;line-height:1.15;letter-spacing:-.01em">${m.titel}</h3><p style="margin:3px 100px 0 0">van ${m.naam}</p>
<p style="${W}margin:12px 0 0;font-size:19px;line-height:1.42">${m.zegt}</p>
<p style="margin:12px 0 0"><b style="font-weight:600">${DAGEN[h.dag][0].toUpperCase() + DAGEN[h.dag].slice(1)} ${h.nr} ${h.maand}, ${h.tijd} uur.</b> <span style="display:block;color:${t.zacht}">${h.erbij}.</span></p>
<div style="display:flex;gap:8px;margin-top:16px">${kijk('f_' + m.film, KN(1) + 'flex:1;')}${knop(KN() + 'flex:1;padding:0 10px;', 'Kaartjes')}</div>`, k === ks[1]) };
const pijl = (doe, p, label) => knop(`display:grid;place-items:center;flex:none;width:44px;height:44px;border-radius:50%;background:${t.vlak2};color:${t.tekst};opacity:{{ ${doe}_zicht }};`, lijntje(p, 23, 2.4), { doe, label });
const pijlen = `<div style="display:flex;gap:8px;padding-top:2px">${pijl('vorige', L, 'Vorige deur')}${pijl('volgende', R, 'Volgende deur')}</div>`;
export const B = {
  naam: 'Ontdek-B', titel: 'B De filmstraat', extra: `.lamp{position:absolute;top:0;height:${H}px;width:380px;transition:opacity .45s;-webkit-mask-image:linear-gradient(90deg,transparent,#000 40px,#000 340px,transparent);mask-image:linear-gradient(90deg,transparent,#000 40px,#000 340px,transparent);pointer-events:none}\n`,
  html: () => wortel(`<main style="padding:0 20px 36px;overflow:hidden">
<section aria-label="De filmstraat" style="position:relative;margin:0 -20px"><div style="position:absolute;z-index:2;left:20px;right:20px;top:14px;pointer-events:none"><h1 style="margin:0;font-weight:600;font-size:28px;line-height:1.1;letter-spacing:-.02em">Loop eens langs</h1><p style="margin:4px 0 0;color:#C3CDF8">Kleine filmhuizen, films van nieuwe makers</p></div>
<div class="rol" id="straat" onScroll="{{ rolt }}" style="overflow-x:auto;overflow-y:hidden;height:${H}px"><div style="position:relative;width:${BR}px;height:${H}px"><img src="${blob('s-uit')}" alt="" style="display:block;width:${BR}px;height:${H}px">
${alle.map((k, i) => `<img class="lamp" src="${blob('s-' + k)}" alt="" style="left:${M + i * VAK - 40}px;opacity:{{ licht_${k} }}">${knop(`position:absolute;left:${M + i * VAK}px;top:90px;width:${VAK}px;height:${H - 90}px;`, '', { doe: 'ga_' + k, label: k === 'leeg' ? 'Lege plek aan het eind van de straat' : HUIZEN[k].naam })}`).join('')}</div></div></section>
<section aria-live="polite" style="padding-top:16px">${ks.map(info).join('')}${als('is_leeg', `<div style="display:flex;align-items:flex-start;gap:8px"><h2 style="flex:1;margin:0;font-weight:600;font-size:34px;line-height:1.05;letter-spacing:-.02em">Hier is nog plek</h2>${pijlen}</div><p style="margin:12px 0 0;font-size:18px">Ken jij een klein filmhuis dat in deze straat hoort? Een zolder, een schuur, een oude bank: alles mag.</p>${knop(KN(1) + 'width:100%;margin-top:18px;', 'Tip een filmhuis')}`, false)}</section>
${kop('Wat draait er wanneer', { m: '38px 0 4px' })}
<ul style="margin:0;padding:0;list-style:none">${volgorde.map((k, i) => { const h = HUIZEN[k], m = MAKERS[h.maker]; return `<li>${knop(`display:flex;align-items:center;gap:14px;box-sizing:border-box;width:100%;min-height:72px;padding:10px 0;${i ? `border-top:1px solid ${t.lijn};` : ''}`, `<span style="flex:none;width:62px;text-align:center;line-height:1"><b style="display:block;font-weight:600;font-size:26px;letter-spacing:-.02em">${h.nr}</b><span style="display:block;margin-top:3px;font-size:15px;color:${t.zacht}">${h.nr === 22 ? 'vanavond' : h.maand}</span></span><span style="flex:1;min-width:0"><b style="display:block;font-weight:500;font-size:19px;line-height:1.2">${m.titel}</b><span style="display:block;margin-top:2px;font-size:16px;color:${t.zacht}">${h.naam}, ${h.tijd}</span></span>${img('n-' + m.film, 'flex:none;width:80px;height:50px;border-radius:5px;')}`, { doe: 'top_' + k })}</li>` }).join('')}</ul>
${kop('Wie maakten dit?')}
${schuif(10, Object.entries(MAKERS).map(([k, m]) => `<figure style="flex:none;width:132px;margin:0">${img('p-' + k, 'width:132px;height:166px;object-position:50% 0;border-radius:8px;')}<figcaption style="margin-top:8px"><b style="display:block;font-weight:500;font-size:18px;line-height:1.15">${m.v} ${m.a}</b><span style="display:block;margin-top:2px;font-size:16px;color:${t.zacht}">${m.oud}, ${m.plaats}</span></figcaption></figure>`).join(''))}
${kop('Zelf een film gemaakt?', { m: '34px 0 5px' })}<p style="margin:0">Stuur hem in, dan zoeken we er een zaaltje bij.</p>${knop(KN() + 'width:100%;margin-top:15px;', 'Stuur je film in')}
</main>${tabbalk()}`),
  logica: () => `const RIJ = ${JSON.stringify(alle)}, VAK = ${VAK}, START = 1, FILMS = ${JSON.stringify([...new Set(ks.map(k => MAKERS[HUIZEN[k].maker].film))])};
class Component extends DCLogic {
  constructor(props) { super(props); this.state = { lijst: [], plek: START }; }
  componentDidMount() { const zet = () => { const s = document.getElementById('straat'); if (s) s.scrollLeft = START * VAK + ${M + VAK / 2} - s.clientWidth / 2; }; zet(); requestAnimationFrame(zet); }
  ${KIJKLOGICA}
  naar(i, boven) {
    i = Math.max(0, Math.min(RIJ.length - 1, i));
    const s = document.getElementById('straat'), zacht = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    this.setState({ plek: i });
    if (s) s.scrollTo({ left: i * VAK + ${M + VAK / 2} - s.clientWidth / 2, behavior: zacht });
    if (boven) window.scrollTo({ top: 0, behavior: zacht });
  }
  renderVals() {
    const p = this.state.plek, v = {
      rolt: e => { const s = e.currentTarget, i = Math.max(0, Math.min(RIJ.length - 1, Math.round((s.scrollLeft + s.clientWidth / 2 - ${M + VAK / 2}) / VAK))); if (i !== this.state.plek) this.setState({ plek: i }); },
      vorige: () => this.naar(p - 1), volgende: () => this.naar(p + 1), vorige_zicht: p ? 1 : .35, volgende_zicht: p < RIJ.length - 1 ? 1 : .35 };
    RIJ.forEach((k, i) => { v['is_' + k] = i === p; v['licht_' + k] = i === p ? 1 : 0; v['ga_' + k] = () => this.naar(i); v['top_' + k] = () => this.naar(i, true); });
    for (const f of FILMS) v['f_' + f] = this.kijk(f);
    return v;
  }
}`,
};
