// crew.mjs: wie er aan elke film meewerkte, als groepsfoto van de laatste draaidag. Beeld van 390 x 580; onderste 400 is ook los te gebruiken.
import { mens, M } from './mensen.mjs'; import { verloop, gloed, sterren, raster, rng, n1 } from './hulp.mjs'; import { STUK } from './films.mjs';
import * as P from './spullen.mjs'; const { arm, hand } = P;
export const FW = 390, FH = 580;
/** Kleren die doorlopen tot de onderrand. */
const lijf = p => { const r = (x, b, k, y = 121) => `<path d="M${x} ${y}h${b}v300h${-b}z" fill="${k}"/>`; switch (p.trui) {
  case 'jas': return r(-13, 28, p.tx || '#FFFFFF') + r(-66, 56, p.tk) + r(12, 54, p.td);
  case 'streep': return r(-62, 124, p.tk) + [136, 158, 180, 202, 224].map(y => `<path d="M-62 ${y}q62 14 124 0v10q-62 14-124 0z" fill="${p.tx}"/>`).join('') + `<path d="M26 121h36v300H26z" fill="#00000024"/>`;
  case 'tuin': return r(-62, 124, p.tx) + r(26, 36, '#00000020') + r(-46, 92, p.tk) + r(18, 28, p.td) + `<path d="M-14 132h28v20q-14 8-28 0z" fill="${p.td}"/>`;
  case 'regen': return r(-66, 132, p.tk) + r(28, 38, p.td) + `<path d="M0 121v300" stroke="#00000030" stroke-width="3"/><circle cx="-7" cy="124" r="3" fill="#FFFFFF"/>`;
  default: return r(-62, 124, p.tk) + r(26, 36, p.td) } };
/** Iemand op de foto. o.voor = wat diegene vasthoudt (in de maat van de mens), o.achter = wat erachter zit. */
const zet = (k, x, y, s, o = {}) => { const p = { ...M[k], ...o }; return `<g transform="translate(${x} ${y}) scale(${s})${o.kantel ? ` rotate(${o.kantel})` : ''}">${o.achter || ''}${mens(p)}${lijf(p)}${o.voor || ''}</g>` };
const op = (x, y, inh, s = 1, h = 0) => `<g transform="translate(${x} ${y})${h ? ` rotate(${h})` : ''}${s === 1 ? '' : ` scale(${s})`}">${inh}</g>`;
/** Onderarm met hand, los op de foto: van (x1,y1) naar (x2,y2). */
const greep = (k, x1, y1, x2, y2, o = {}) => arm(k, [[x1, y1], [x2, y2]], { recht: 1, w: 24, r: 12, ...o });

export const FOTO = {
  /* De snackbar, half zes ’s ochtends. */
  frituur: { wie: { kofi: [57, 236, 1], bo: [150, 214, 1], selma: [246, 220, 1], noud: [335, 240, 1], idris: [74, 362, 1.1], yara: [196, 344, 1.18], nel: [318, 364, 1.1] },
    svg: z => `<defs>${verloop('fa', [[0, '#071722'], [.55, '#123646'], [1, '#0A1C26']])}${gloed('fg', '#FFC864', .6)}${P.LAMPDEF}</defs><rect width="390" height="580" fill="url(#fa)"/><ellipse cx="195" cy="200" rx="330" ry="240" fill="url(#fg)"/>
      <g transform="translate(-26 78) scale(1.340)">${STUK.snack.replace(STUK.tante, '')}</g><rect y="352" width="390" height="228" fill="#0A1C26"/>
      ${P.hengel(214, 232, 64, 108, { m: 1.05 })}${z('kofi', { kantel: -3 })}${z('bo')}${op(300, 112, P.lampkop(true), .86, -20)}<path d="M308 124L292 330" stroke="#12183F" stroke-width="7" stroke-linecap="round"/>${z('selma', { kantel: 2 })}
      ${arm('bo', [[190, 318], [222, 276], [204, 224]], { w: 21, hoek: -40 })}${z('noud', { op: P.hoed, trui: 'jas', tk: '#1C2A3E', td: '#111B2A', tx: '#F2E3C2', kantel: 3 })}${op(293, 262, hand('selma', 0, 0, 11, 20))}
      ${greep('kofi', 8, 372, 22, 330, { w: 20 })}${op(40, 322, P.camera, .84, -4)}
      ${z('idris', { mond: 'glim', kantel: -2 })}${z('nel', { op: P.koksmuts, kantel: 2 })}${z('yara')}
      ${op(74, 478, P.kroketblad, .92)}${greep('idris', 10, 556, 24, 495)}${greep('idris', 134, 556, 122, 495, { kl: M.idris.td, rand: '#184F34' })}${op(340, 468, P.mayo, 1.05, 8)}${greep('nel', 376, 566, 338, 494, { kl: M.nel.td, rand: '#B9AE98', hoek: -80 })}
      ${op(196, 480, P.klapper('FRITUUR', 20), 1.02, -5)}${greep('yara', 118, 578, 148, 526, { hoek: 60 })}${greep('yara', 278, 576, 249, 514, { kl: M.yara.td, rand: '#1F3796', hoek: -60 })}` },
  /* Het strand van Den Helder. De maan is een bouwlamp achter bakpapier. */
  zee: { wie: { teun: [56, 240, 1], fleur: [204, 214, 1.02], pleun: [334, 240, 1], opa: [82, 364, 1.12], bo: [198, 346, 1.18], wies: [320, 364, 1.1] },
    svg: z => `<defs>${verloop('za', [[0, '#081247'], [.6, '#1B3BA6'], [1, '#4A78DC']])}${verloop('zw', [[0, '#2C57C4'], [.4, '#1A3A9E'], [1, '#0F2473']])}${P.LAMPDEF}</defs><rect width="390" height="260" fill="url(#za)"/>${sterren(70, 390, 220, 5)}<rect y="256" width="390" height="324" fill="url(#zw)"/>
      ${STUK.glinster(124, 262, 420, 11, 60, 150)}<path d="M0 372q70-26 156-8t140-4 94-14V580H0z" fill="#EAF1FF"/><path d="M0 382q70-26 156-8t140-4 94-14V580H0z" fill="#5F74C9"/>
      <path d="M128 120L104 380" stroke="#8A5A3A" stroke-width="7" stroke-linecap="round"/>${op(130, 104, P.maan(56))}
      ${z('teun', { mond: 'glim', kantel: 3 })}${arm('teun', [[66, 336], [92, 300], [113, 262]], { w: 21, hoek: 10 })}${z('fleur', { kantel: -2 })}${P.hengel(384, 420, 262, 120, { m: 1.02 })}${z('pleun', { kantel: -2 })}
      ${op(322, 300, `<g transform="translate(0 0)">${P.truien}</g>`, .82, -3)}
      ${op(262, 292, P.camera, .74, 6)}
      ${z('opa', { kantel: -3, op: '' })}${z('wies', { op: P.koptelefoon('#E4483A', 54), kantel: 2 })}${op(380, 410, hand('wies', 0, 0, 12, 20))}
      <path d="M44 402q-30 34 8 62t26 60-20 70" fill="none" stroke="#E5382F" stroke-width="4" stroke-linecap="round"/>${op(80, 368, P.telefoon, 1.12, -3)}${greep('opa', 8, 480, 30, 388, { hoek: -10 })}
      ${z('bo')}${op(198, 484, P.klapper(['OPA BELT', 'DE ZEE'], 17), 1.02, 4)}${greep('bo', 118, 578, 146, 512, { hoek: 60 })}${greep('bo', 278, 576, 244, 524, { kl: M.bo.td, rand: '#22708F', hoek: -60 })}` },
  /* Het stoplicht bij Assen, net voor zonsondergang. */
  groen: { wie: { sem: [52, 240, 1], koe: [158, 206, .92], harm: [262, 224, 1], ravi: [342, 246, 1], mina: [74, 364, 1.1], teun: [196, 346, 1.18], bo: [320, 364, 1.1] },
    svg: z => `<defs>${verloop('ga', [[0, '#2A1C6B'], [.42, '#7C3A93'], [.76, '#EC6A5E'], [1, '#FFC272']])}${gloed('gz', '#FFE9A8', .9)}${gloed('gr', '#FF4438', .85)}${P.LAMPDEF}</defs><rect width="390" height="184" fill="url(#ga)"/><circle cx="214" cy="180" r="130" fill="url(#gz)"/><circle cx="214" cy="180" r="42" fill="#FFF0BE"/>
      <g fill="#FFB9A0" opacity=".45"><rect x="-20" y="92" width="150" height="11" rx="5.500"/><rect x="34" y="114" width="120" height="8" rx="4"/><rect x="196" y="52" width="110" height="9" rx="4.500"/></g><g fill="none" stroke="#170E36" stroke-width="2.600" stroke-linecap="round"><path d="M150 62q8-9 14 0 6-9 14 0M196 84q6-7 11 0 5-7 11 0"/></g>
      <g transform="translate(76 182) scale(.86)">${STUK.trekker.replace(/#5B2A78/g, '#7C3A93')}</g><path d="M0 181h390v400H0z" fill="#3A1C5E"/><path d="M0 180h390v5H0z" fill="#F0705A" opacity=".6"/>
      ${op(340, 210, STUK.stoplicht.replace(/url\(#r\)/g, 'url(#gr)').replace(/#170E36/g, '#12183F'), 1.05)}
      ${z('sem', { kantel: -3 })}<path d="M94 330h129v250H94z" fill="#F4F0E8"/><path d="M94 330h40v90q-20 6-40-10z" fill="#1B1233"/>${op(158, 206, P.koekop, .92)}${z('ravi', { kantel: 3 })}${z('harm', { kantel: -1 })}
      ${op(38, 330, P.stuur, .8, -6)}
      ${z('mina', { kantel: -2 })}${z('bo', { op: P.koptelefoon('#20264F', 58), kantel: 2 })}${z('teun', { mond: 'glim' })}
      ${op(60, 480, P.camera, 1.06, -3)}${greep('mina', 2, 556, 20, 488, { kl: M.mina.tx, rand: '#5FA9C6' })}${greep('mina', 118, 560, 100, 488, { kl: M.mina.tx, rand: '#5FA9C6' })}
      ${op(334, 478, P.microfoon, 1.02, 14)}${greep('bo', 372, 570, 332, 506, { kl: M.bo.td, rand: '#22708F', hoek: -80 })}
      ${op(196, 484, P.klapper(['WACHT', 'OP GROEN'], 17), 1.02, -4)}${greep('teun', 118, 578, 148, 526, { hoek: 60 })}${greep('teun', 278, 576, 249, 512, { kl: M.teun.td, rand: '#184F34', hoek: -60 })}` },
  /* Bij de lift van karton. */
  lift: { wie: { kofi: [54, 240, 1], ayla: [150, 216, 1], tycho: [244, 220, 1], selma: [338, 242, 1], loes: [72, 364, 1.1], ravi: [196, 346, 1.18], teckel: [322, 376, 1.2] },
    svg: z => `<defs>${P.LAMPDEF}</defs><rect width="390" height="580" fill="#F3B8B4"/><g stroke="#E89B9B" stroke-width="2.400" opacity=".6">${[18, 52, 86, 304, 338, 372].map(x => `<path d="M${x} 0v400"/>`).join('')}</g><rect y="330" width="390" height="250" fill="#8E3B4C"/>
      <path d="M92 44h206v340H92z" fill="#5E2536"/><path d="M102 54h186v330H102z" fill="#D98A3A"/><path d="M112 64h166v320H112z" fill="#FFE7B0"/><path d="M112 64h166v22H112z" fill="#FFF6D8"/><path d="M112 86h50v300h-50zM228 86h50v300h-50z" fill="#F7D791"/><path d="M162 86v300M228 86v300" stroke="#E9BF6D" stroke-width="2.600"/><rect x="164" y="20" width="62" height="30" rx="5" fill="#2A1530"/><text x="195" y="42" text-anchor="middle" font-family="Jost" font-weight="700" font-size="21" fill="#FF6A55">2½</text>
      <g transform="translate(24 0) scale(1.250)">${STUK.lamp(16, 0)}${STUK.lamp(262, 0)}</g>${op(348, 92, STUK.cijfer(0, 0, 3, 20))}${op(42, 96, STUK.plant(0, 40), 1.1)}
      ${z('kofi', { kantel: -3 })}${z('ayla', { kantel: -2 })}${z('selma', { kantel: 2 })}${z('tycho', { kantel: 2 })}
      ${op(30, 330, P.camera, .8, -5)}${op(262, 330, P.keyboard, .84, -8)}
      ${z('loes', { kantel: -2 })}${op(322, 376, P.teckelkop, 1.2)}<path d="M270 494q52-30 104 0l6 90H262z" fill="#4C8CC9"/><path d="M330 480q24 2 44 14l6 90h-42q8-60-8-104z" fill="#38719F"/>${z('ravi')}
      ${op(66, 482, P.taart, 1.02)}${greep('loes', 0, 566, 14, 512)}${greep('loes', 128, 566, 116, 512, { kl: M.loes.td, rand: '#8F2A48' })}
      ${op(196, 484, P.klapper(['DERDE', 'VERDIEPING'], 16.500), 1.02, 4)}${greep('ravi', 118, 578, 146, 512, { hoek: 60 })}${greep('ravi', 278, 576, 244, 524, { kl: M.ravi.td, rand: '#488C6C', hoek: -60 })}` },
  /* Het veld in Leeuwarden, vijf over tien. */
  gras: { wie: { wies: [66, 236, 1], noud: [196, 210, 1.02], idris: [328, 236, 1], mina: [74, 364, 1.1], fleur: [196, 346, 1.18], yara: [320, 364, 1.06] },
    svg: z => `<defs>${verloop('sa', [[0, '#06152E'], [1, '#17406A']])}${gloed('sl', '#EAF6FF', .85)}${P.LAMPDEF}</defs><rect width="390" height="330" fill="url(#sa)"/>${sterren(34, 390, 150, 8)}
      <path d="M0 232q90-18 200-8t190-6v60H0z" fill="#0C2A3E"/><g transform="translate(46 44)"><circle cx="10" cy="10" r="120" fill="url(#sl)"/><path d="M8 20h7v260H8z" fill="#33506E"/><rect x="-22" y="-14" width="66" height="36" rx="4" fill="#33506E"/>${[[-10, -4], [11, -4], [32, -4], [-10, 11], [11, 11]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6.500" fill="#FFFFFF"/>`).join('')}<circle cx="32" cy="11" r="6.500" fill="#1B3350"/></g>
      <path d="M0 270h390v310H0z" fill="#23934F"/><path d="M0 312h390v44H0zM0 404h390v50H0zM0 510h390v70H0z" fill="#1C8346"/><path d="M0 270h390v5H0z" fill="#F2FFF4"/>
      <g stroke="#F2FFF4" stroke-width="1.200" opacity=".55">${Array.from({ length: 23 }, (_, i) => `<path d="M${42 + i * 14} 118v176"/>`).join('')}${Array.from({ length: 12 }, (_, i) => `<path d="M36 ${126 + i * 14}h318"/>`).join('')}</g><path d="M34 300V114h322v186" fill="none" stroke="#FFFFFF" stroke-width="10" stroke-linejoin="round"/>
      ${P.hengel(384, 330, 256, 92, { m: 1.02, stok: '#0A0F2E' })}${z('wies', { kantel: -3 })}${z('idris', { mond: 'glim', op: P.koptelefoon('#E4483A', 54), kantel: 2 })}${op(379, 318, hand('idris', 0, 0, 11, 20))}${z('noud', { op: P.sjaal('#FFFFFF', '#2F6FB3') })}
      ${op(28, 330, P.camera, .8, -4)}
      ${z('mina', { kantel: -2, tx: '#FF7BA3', tk: '#241A55', td: '#17103A' })}${z('yara', { kantel: 3 })}${z('fleur')}
      ${op(20, 456, P.handschoen, .96, -14)}${op(112, 470, P.handschoen, .96, 10)}
      ${op(338, 480, P.soep, 1.02, 6)}${greep('yara', 378, 570, 338, 500, { kl: M.yara.td, rand: '#1F3796', hoek: -80 })}
      ${op(196, 484, P.klapper('KUNSTGRAS', 18), 1.02, -4)}${greep('fleur', 118, 578, 148, 526, { hoek: 60, rand: '#FF7BA3' })}${greep('fleur', 278, 576, 249, 512, { rand: '#FF7BA3', hoek: -60 })}${op(276, 552, P.voetbal, .94)}` },
  /* De voortuin in Tilburg, in de kleuren van de film. */
  caravan: { wie: { cem: [282, 134, .84], sem: [58, 238, 1], tycho: [336, 246, .98], pleun: [74, 364, 1.1], ayla: [196, 346, 1.18], ravi: [320, 366, 1.08] },
    svg: z => `<defs>${raster('ch', '#FF4B82', 6.500, 2.100, 28)}<clipPath id="craam"><rect x="232" y="82" width="98" height="78" rx="12"/></clipPath></defs><rect width="390" height="580" fill="#F8EFDD"/><rect width="390" height="330" fill="url(#ch)" opacity=".5"/><circle cx="66" cy="78" r="44" fill="#FF4B82"/><path d="M0 268q120-16 220-5t170-7v324H0z" fill="#3B3FBF"/>
      <path d="M-20 122Q90 172 176 60" fill="none" stroke="#2338C4" stroke-width="2.600"/>${[[22, 137, `<path d="M-15 0h30l3 24H4L0 13-4 24h-14z" fill="#2338C4"/>`, 4], [66, 141, `<path d="M-6 0h11v22l10 8q-2 8-10 6l-14-10z" fill="#FF4B82"/>`, -4], [92, 135, `<path d="M-6 0h11v22l10 8q-2 8-10 6l-14-10z" fill="#FF4B82"/>`, -10]].map(([x, y, g, h]) => op(x, y, g, 1, h)).join('')}
      <path d="M118 282V130q0-68 66-76 110-14 230 0v228z" fill="#F8EFDD" stroke="#2338C4" stroke-width="6"/><path d="M118 196h300v86H118z" fill="#FF4B82"/><path d="M118 196h300" stroke="#2338C4" stroke-width="5"/><circle cx="352" cy="284" r="32" fill="#2338C4"/><circle cx="352" cy="284" r="13" fill="#F8EFDD"/>
      <rect x="142" y="82" width="70" height="78" rx="12" fill="#2338C4"/><path d="M148 88h58v26h-58z" fill="#FF4B82"/><path d="M148 96h58M148 104h58" stroke="#F8EFDD" stroke-width="2.600"/>
      <rect x="226" y="76" width="110" height="90" rx="16" fill="#2338C4"/><rect x="232" y="82" width="98" height="78" rx="12" fill="#16268F"/><g clip-path="url(#craam)">${z('cem', { kantel: -4 })}</g><path d="M222 160h118v11H222z" fill="#F8EFDD" stroke="#2338C4" stroke-width="4"/>${op(248, 154, hand('cem', 0, 0, 9))}${op(318, 148, P.mok, .86)}
      ${z('sem', { op: P.koptelefoon('#20264F', 56), kantel: -3 })}${z('tycho', { kantel: 3 })}
      ${z('pleun', { kantel: -2 })}${z('ravi', { kantel: 2 })}${z('ayla')}
      ${op(338, 486, P.camera, 1.02, 4)}${greep('ravi', 384, 566, 376, 494, { kl: M.ravi.td, rand: '#488C6C' })}${greep('ravi', 286, 566, 300, 494, { kl: M.ravi.tk, rand: M.ravi.td })}
      ${op(64, 506, P.kabouterEcht.replaceAll('#E4483A', '#FFD15C').replaceAll('#B32E22', '#D9A02C'), 1.02, -3)}${greep('pleun', 2, 566, 34, 520, { hoek: 60 })}${greep('pleun', 126, 566, 96, 524, { kl: M.pleun.td, rand: '#8E2419', hoek: -60 })}
      ${op(196, 484, P.klapper(['MIJN BROER IS', 'EEN CARAVAN'], 14), 1.02, 4)}${greep('ayla', 118, 578, 146, 512, { hoek: 60 })}${greep('ayla', 278, 576, 244, 524, { kl: M.ayla.td, rand: '#AE2C55', hoek: -60 })}` },
  /* De keuken in Almere, met de stad van karton op tafel. */
  karton: { wie: { selma: [58, 236, 1], sem: [196, 208, 1.02], fleur: [332, 238, 1], mina: [76, 362, 1.08], kofi: [198, 344, 1.18], yara: [320, 364, 1.06] },
    svg: z => `<defs>${P.LAMPDEF}</defs><rect width="390" height="580" fill="#7DBCCB"/><g fill="#F7F4EC"><path d="M34 70q8-26 36-20 14-22 40-8 28-8 30 20 3 14-14 14H46q-17 0-12-6z"/><path d="M268 48q6-20 28-14 14-17 34-6 22-6 26 14 0 12-12 12h-64q-14 0-12-6z"/></g><path d="M88 0v34M314 0v26" stroke="#F7F4EC" stroke-width="2"/>
      <g transform="translate(0 330)">${STUK.doos(52, 96, 210, '#C08A4E', '#8F6236', [3, 5])}${STUK.doos(196, 104, 250, '#CF9C60', '#9A6C3C', [3, 6])}${STUK.doos(338, 98, 200, '#C08A4E', '#8F6236', [3, 5])}${STUK.doos(126, 60, 160, '#DDB27A', '#A87B48', [2, 3])}${STUK.doos(268, 62, 172, '#D9A768', '#A57641', [2, 4])}</g><rect y="326" width="390" height="260" fill="#B98750"/>
      ${op(116, 168, P.bureaulamp, .9)}${z('selma', { kantel: -2 })}${op(146, 206, '')}${z('fleur', { kantel: 3 })}
      <path d="M262 330L286 232" stroke="#17205C" stroke-width="38" stroke-linecap="round"/><path d="M262 330L286 232" stroke="#26307C" stroke-width="34" stroke-linecap="round"/><path d="M279 218l25 6-3 14-26-6z" fill="#F7F4EC"/>${op(294, 196, `<path d="M-14 26q-6-18-4-32l-9-12q-3-8 4-10 6-1 9 7l4 8v-24q0-8 7-8t7 8v20l4-22q2-8 8-6t6 9l-3 22 8-14q5-7 9-4t2 11l-9 28q0 12-6 20z" fill="#8A5638"/><path d="M0-14v14M12-16L9-1M24-8l-6 12" stroke="#643923" stroke-width="1.800" stroke-linecap="round"/>`, .92, 6)}${z('sem')}
      ${z('mina', { kantel: -2 })}${z('yara', { kantel: 2 })}${z('kofi')}
      ${op(60, 470, P.pop, 1.04, -3)}${greep('mina', 118, 568, 74, 506, { kl: M.mina.tx, rand: '#5FA9C6', hoek: -60 })}${op(336, 476, P.microfoon, 1.02, 10)}${greep('yara', 376, 570, 336, 506, { kl: M.yara.td, rand: '#1F3796', hoek: -80 })}
      ${op(196, 484, P.klapper(['ZONDAG,', 'ALLES DICHT'], 16), 1.02, -4)}${greep('kofi', 118, 578, 148, 526, { hoek: 60 })}${greep('kofi', 278, 576, 249, 512, { kl: M.kofi.td, rand: '#9E4E14', hoek: -60 })}${op(284, 552, P.doosje, .86)}` },
};
export const fotoSvg = k => { const F = FOTO[k], z = (w, o) => zet(w, ...F.wie[w], o); return F.svg(z) };
