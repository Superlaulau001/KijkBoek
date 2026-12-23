// r1: Kleurbanen. Elke maker krijgt een baan in de kleur van de eigen film, met het portret, de naam en het filmbeeld groot in beeld.
import { t, wortel, tabbalk, h1, img, als, knop, blob } from './blokken.mjs'; import { MAK, ORDE, top, extra, neer, meer, slot, script } from './meer.mjs';
const I = '#050A2E', L = '#FFFFFF';
const BAAN = { bo: ['#3459CF', L], selma: ['#BFE6D6', I], ravi: ['#F3B0B0', I], noud: ['#B62B38', L], teun: ['#FF9A78', I], wies: ['#A5DBF2', I], ayla: ['#FF7AA2', I], kofi: ['#DDA764', I], idris: ['#7E3F86', L], fleur: ['#4CC47C', I], pleun: ['#45C3DC', I], mina: ['#FAD0D9', I], tycho: ['#5636A6', L] };
const baan = (k, i) => { const m = MAK[k], [bg, kl] = BAAN[k], rechts = i % 2;
  return `<article style="margin:0 -20px;background:${bg};color:${kl}"><div style="display:flex;flex-direction:${rechts ? 'row-reverse' : 'row'};align-items:flex-end;min-height:276px;overflow:hidden">
<img src="${blob('q-' + k)}" alt="Portret van ${m.naam}" style="display:block;flex:none;width:49.500%;height:auto;margin-${rechts ? 'right' : 'left'}:-3%">
<div style="flex:1;min-width:0;padding:20px ${rechts ? '4px 16px 20px' : '20px 16px 4px'};align-self:stretch;display:flex;flex-direction:column;justify-content:space-between;gap:12px"><h2 style="margin:0;font-weight:600;font-size:35px;line-height:.94;letter-spacing:-.035em">${m.v}<br>${m.a}</h2><div>${img('n-' + m.film, 'width:100%;aspect-ratio:16/9;border-radius:6px;', `Beeld uit ${m.titel}`)}<p style="margin:9px 0 0;font-weight:600;font-size:20px;line-height:1.14">${m.titel}</p><p style="margin:3px 0 0;font-size:16px;line-height:1.3">${m.zin}</p></div></div></div>
${knop(`display:flex;align-items:center;justify-content:space-between;width:100%;min-height:52px;box-sizing:border-box;padding:0 20px;background:${kl === I ? 'rgba(5,10,46,.12)' : 'rgba(5,10,46,.3)'};font-weight:600;font-size:17px;`, `<span>${als(`m_${k}.dicht`, 'Wie deden er mee?')}${als(`m_${k}.open`, 'Inklappen', false)}</span>${neer('m_' + k)}`, { doe: `m_${k}.zet`, label: `Meer over ${m.naam}`, x: ` aria-expanded="{{ m_${k}.aan }}"` })}
${als(`m_${k}.open`, `<div style="padding:22px 20px 30px;background:${t.vlak};color:${t.tekst};overflow:hidden">${meer(k, { zin: false })}</div>`, false)}</article>` };
export const R1 = { naam: 'Makers-1', titel: '1 Kleurbanen', extra,
  html: () => wortel(`<main style="padding:0 20px 36px">${h1('Ontdek')}${top()}
<h2 style="margin:26px 0 16px;font-weight:600;font-size:30px;line-height:1.08;letter-spacing:-.02em">Nog dertien makers</h2>
${ORDE.map(baan).join('\n')}
${slot()}</main>${tabbalk()}`), logica: () => script() };
