// Zes verzonnen kleine films voor de rij 'KijkBoek favorites', in dezelfde tekenstijl (viewBox 200x300).
const den = (x, y, s, a, b) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-6 34h12v16H-6z" fill="#6B4530"/><path d="M0-72L24-30H13L31 2H16L36 36H-36L-16 2H-31L-13-30H-24z" fill="${a}"/><path d="M0-72L24-30H13L31 2H16L36 36H0z" fill="${b}"/></g>`;
const lepel = (x, y, a, b, krom) => `<g transform="translate(${x} ${y})">${krom ? `<path d="M0 10v10q0 9 9 11 8 2 8 10" stroke="${a}" stroke-width="6" fill="none" stroke-linecap="round"/>` : `<path d="M-2.600 10h5.200L5 40q0 4-5 4t-5-4z" fill="${a}"/>`}<ellipse rx="11.500" ry="15" fill="${a}"/><path d="M-7 1q0-10 7-12" stroke="${b}" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
const kaart = (h, s, k) => `<g transform="rotate(${h} 100 330)"><rect x="80" y="217" width="40" height="58" rx="5" fill="#FFF6E6" stroke="#E3CDB4" stroke-width="1.500"/><text x="86" y="235" font-family="Abril Fatface" font-size="16" fill="${k}">${s}</text></g>`;
export default {
  vos: { t: 'Tot de vos komt', en: 'Until the Fox Comes', r: 0, k: '#3E7C97', svg: `
    <rect width="200" height="300" fill="#BCE0EF"/><circle cx="104" cy="150" r="66" fill="#E2F3FA"/>
    ${den(26, 178, .86, '#2E7774', '#1D5659')}${den(176, 184, .78, '#2E7774', '#1D5659')}${den(66, 190, .46, '#5B9C9B', '#43827F')}${den(143, 192, .42, '#5B9C9B', '#43827F')}
    <path d="M0 222q44-20 96-10t104-10v98H0z" fill="#fff"/><path d="M118 214q46 4 82-12v98h-52q8-56-30-86z" fill="#D7E7F0"/>
    <ellipse cx="106" cy="278" rx="54" ry="8" fill="#B9D3E1"/>
    <path d="M118 272q48 4 52-40 2-24-14-36 4 24-12 38-18 12-26 38z" fill="#E8622A"/><path d="M170 232q2-24-14-36 3 16-3 28 8 6 17 8z" fill="#fff"/>
    <path d="M70 276q-6-56 30-84 36 28 30 84z" fill="#F0702F"/><path d="M100 192q36 28 30 84h-24q8-46-6-84z" fill="#C94F1E"/><path d="M100 196q18 22 11 48-11 12-22 0-7-26 11-48z" fill="#fff"/>
    <path d="M78 240h16v36q-2 4-9 4t-9-4zM106 240h16v36q-2 4-8 4t-8-4z" fill="#F0702F"/><path d="M77 262h17v14q-2 4-9 4t-9-4zM106 262h16l1 14q-2 4-9 4t-8-4z" fill="#3A1B14"/>
    <path d="M64 142l4-42 28 24zM136 142l-4-42-28 24z" fill="#F0702F"/><path d="M136 142l-4-42-28 24z" fill="#C94F1E"/><path d="M70 130l2-19 13 12zM130 130l-2-19-13 12z" fill="#3A1B14"/>
    <path d="M58 148q8-30 42-30t42 30q-6 34-42 52-36-18-42-52z" fill="#F0702F"/><path d="M100 118q34 0 42 30-6 34-42 52z" fill="#C94F1E"/>
    <path d="M58 148q24 0 42 52-36-18-42-52z" fill="#fff"/><path d="M142 148q-24 0-42 52 36-18 42-52z" fill="#E3EDF3"/>
    <path d="M76 154q7-7 14 0M110 154q7-7 14 0" stroke="#3A1B14" stroke-width="3.600" fill="none" stroke-linecap="round"/><ellipse cx="100" cy="194" rx="7" ry="5.500" fill="#1C1410"/>
    <text x="100" y="42" text-anchor="middle" font-family="Abril Fatface" font-size="29" fill="#17324D">Tot de</text><text x="100" y="84" text-anchor="middle" font-family="Abril Fatface" font-size="41" fill="#17324D">vos komt</text>` },
  lepels: { t: 'Negen lepels', en: 'Nine Spoons', r: 0, k: '#5A6072', svg: `
    <rect width="200" height="300" fill="#C6CBD8"/>
    ${[0, 1, 2].flatMap(r => [0, 1, 2].map(k => lepel(42 + k * 58, 122 + r * 64, r === 1 && k === 2 ? '#FF5B2E' : '#171A26', r === 1 && k === 2 ? '#FFC4AD' : '#5C647C', r === 1 && k === 2))).join('')}
    <text font-family="Syne" font-weight="800" font-size="35" fill="#171A26"><tspan x="14" y="44">negen</tspan><tspan x="14" y="80">lepels</tspan></text>` },
  thee: { t: 'Theepauze', en: 'Tea Break', r: 0, k: '#B24A39', svg: `
    <rect width="200" height="300" fill="#FF8B74"/><circle cx="92" cy="176" r="88" fill="#FFA38F"/>
    <g fill="none" stroke="#FFE9E1" stroke-width="6" stroke-linecap="round"><path d="M70 136q-10-12 0-24t0-24M126 134q-10-12 0-24t0-24"/></g>
    <path d="M0 262h200v38H0z" fill="#8C1F35"/><ellipse cx="96" cy="264" rx="88" ry="14" fill="#F3E6E4"/><path d="M96 250q88 0 88 14t-88 14q56-10 0-28z" fill="#D3BFC2"/>
    <path d="M160 184q34-8 34 18t-44 30" fill="none" stroke="#D3BFC2" stroke-width="12" stroke-linecap="round"/>
    <path d="M24 170q0 90 72 92 72-2 72-92z" fill="#fff"/><path d="M130 170h38q0 90-72 92 38-20 34-92z" fill="#DCCBCE"/>
    <ellipse cx="96" cy="170" rx="72" ry="21" fill="#fff"/><ellipse cx="96" cy="172" rx="63" ry="16" fill="#9A4A1C"/><path d="M96 156q63 0 63 16t-63 16q34-14 0-32z" fill="#7A3512"/>
    <ellipse cx="92" cy="170" rx="38" ry="10" fill="#C98D45"/><ellipse cx="92" cy="167" rx="38" ry="10" fill="#F2C57C"/><g fill="#C98D45"><circle cx="66" cy="168" r="1.500"/><circle cx="118" cy="168" r="1.500"/><circle cx="92" cy="174" r="1.500"/></g>
    <circle cx="68" cy="158" r="8" fill="#F4B58E"/><path d="M60 157q0-9 8-9t8 7q-8-3-16 2z" fill="#3A1D10"/><path d="M65 158h9" stroke="#1C1410" stroke-width="3" stroke-linecap="round"/><path d="M76 160q10-7 24 0l2 6H76z" fill="#2B4FB8"/><path d="M99 162l22 1q4 0 4 3H99z" fill="#F4B58E"/><path d="M122 158h4v8h-4z" fill="#F4B58E"/>
    <text x="100" y="52" text-anchor="middle" font-family="Alfa Slab One" font-size="28.500" fill="#8C1F35">Theepauze</text>` },
  wol: { t: 'Huis van wol', en: 'House of Yarn', r: 0, k: '#7C8A1F', svg: `
    <rect width="200" height="300" fill="#C9D552"/><path d="M0 248q60-12 200 0v52H0z" fill="#9DAE2E"/>
    <path d="M52 98l84 96M150 94L70 192" stroke="#FFF6E6" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="96" r="8" fill="#2B2F6B"/><circle cx="152" cy="92" r="8" fill="#2B2F6B"/>
    <circle cx="100" cy="196" r="66" fill="#E0396E"/><path d="M122 134a66 66 0 0 1-10 127q38-56 10-127z" fill="#B02553"/>
    <g fill="none" stroke="#FF8DB0" stroke-width="4.500" stroke-linecap="round"><path d="M42 172q40-44 98-22M36 192q46-52 116-20M38 212q14-20 30-30M124 160q24 10 36 30"/></g><g fill="none" stroke="#FF8DB0" stroke-width="4.500" stroke-linecap="round" opacity=".75"><path d="M58 246q-10-8-14-18M138 250q18-14 24-36M130 236q14-12 20-28"/></g>
    <path d="M84 262v-34q0-16 16-16t16 16v34q-16 4-32 0z" fill="#FFF6E6"/><path d="M100 212q16 0 16 16v34q-8 2-16 2z" fill="#E4CFB8"/><circle cx="110" cy="240" r="2.600" fill="#2B2F6B"/>
    <circle cx="62" cy="208" r="12" fill="#FFF6E6"/><circle cx="62" cy="208" r="8.500" fill="#FFD84D"/><path d="M62 199v18M53 208h18" stroke="#FFF6E6" stroke-width="2.600"/><circle cx="138" cy="208" r="12" fill="#FFF6E6"/><circle cx="138" cy="208" r="8.500" fill="#FFD84D"/><path d="M138 199v18M129 208h18" stroke="#FFF6E6" stroke-width="2.600"/>
    <path d="M112 262q30 24 56 10" stroke="#E0396E" stroke-width="4.500" fill="none" stroke-linecap="round"/>
    <path d="M160 282q-4-18 8-22l-1-9 7 5h7l7-5-1 11q6 12 2 20z" fill="#2B2F6B"/><circle cx="174" cy="262" r="1.600" fill="#FFD84D"/><circle cx="181" cy="262" r="1.600" fill="#FFD84D"/><path d="M188 280q10-4 7-16" stroke="#2B2F6B" stroke-width="4" fill="none" stroke-linecap="round"/>
    <text x="100" y="42" text-anchor="middle" font-family="Righteous" font-size="33" fill="#2B2F6B">Huis</text><text x="100" y="76" text-anchor="middle" font-family="Righteous" font-size="33" fill="#2B2F6B">van wol</text>` },
  meer: { t: 'Het roze meer', en: 'The Pink Lake', r: 0, k: '#A83E78', svg: `
    <rect width="200" height="300" fill="#FFD7B8"/><circle cx="142" cy="150" r="34" fill="#FFF3DF"/>
    <path d="M0 176l34-34 26 20 38-44 34 40 22-16 46 34v10H0z" fill="#8E4F93"/><path d="M98 118l34 40 22-16 46 34v10h-88q10-34-14-68z" fill="#6C3576"/>
    <path d="M0 178h200v122H0z" fill="#EE5F9B"/><path d="M0 178h200v9H0z" fill="#FFA9C9"/><g stroke="#FFA9C9" stroke-width="5" stroke-linecap="round"><path d="M14 204h44M150 200h36M30 262h30M150 256h38M84 286h52M12 234h20"/></g><g stroke="#C73E7C" stroke-width="5" stroke-linecap="round"><path d="M60 218h26M126 218h30M8 280h34M160 280h30"/></g>
    <path d="M58 240q42 8 92 0l-12 20q-34 4-66 0z" fill="#C73E7C"/>
    <path d="M52 220h102q-6 24-20 24H72q-14 0-20-24z" fill="#fff"/><path d="M112 220h42q-6 24-20 24h-28q10-10 6-24z" fill="#D9C9DB"/><path d="M52 220h102l-2 6H54z" fill="#5A2468"/>
    <path d="M88 220q-2-26 14-26t16 26z" fill="#FFC62B"/><path d="M104 194q14 2 14 26h-12q4-14-2-26z" fill="#DE9A0A"/><circle cx="103" cy="184" r="10" fill="#8A4B2A"/><path d="M92 183q-2-13 11-13t12 12q-12-6-23 1z" fill="#1C1026"/>
    <path d="M100 206l-52 30M106 206l54 26" stroke="#5A2468" stroke-width="4" stroke-linecap="round"/>
    <text x="16" y="50" font-family="DM Serif Display" font-size="40" fill="#5A2468">Het roze</text><text x="16" y="92" font-family="DM Serif Display" font-size="46" fill="#5A2468">meer</text>` },
  nonna: { t: 'Nonna speelt vals', en: 'Nonna Cheats', r: 0, k: '#7A3A20', svg: `
    <rect width="200" height="300" fill="#8B3F22"/><circle cx="100" cy="172" r="84" fill="#A65230"/>
    <path d="M30 300q0-74 70-74t70 74z" fill="#1F1A2E"/><path d="M116 228q54 8 54 72h-36q6-44-18-72z" fill="#110D1B"/><path d="M76 232q24 18 48 0l6 12q-30 18-60 0z" fill="#FFF6E6"/>
    <g transform="rotate(20 124 96)"><rect x="112" y="78" width="26" height="38" rx="3.500" fill="#FFF6E6"/><path d="M125 88q7 5 6 10-3 3-6 0-3 3-6 0-1-5 6-10z" fill="#D8322A"/></g>
    <circle cx="100" cy="112" r="21" fill="#EDE8F2"/><path d="M106 92a21 21 0 0 1-2 41q12-20 2-41z" fill="#C6BDD2"/>
    <path d="M50 166q0-48 50-48t50 48q4 22-6 34H56q-10-12-6-34z" fill="#EDE8F2"/><path d="M110 119q40 6 40 47 4 22-6 34h-20q14-44-14-81z" fill="#C6BDD2"/>
    <path d="M60 168q2-30 40-30t40 30q2 34-16 54-24 16-48 0-18-20-16-54z" fill="#F2BE98"/><path d="M116 140q24 6 24 28 2 34-16 54-8 5-18 7 22-34 10-89z" fill="#D99A72"/>
    <path d="M62 164q8-22 38-22t38 22q-14-10-38-10t-38 10z" fill="#EDE8F2"/>
    <g fill="#FFF6E6" stroke="#1F1A2E" stroke-width="4"><circle cx="82" cy="178" r="14"/><circle cx="118" cy="178" r="14"/></g><path d="M96 176q4-3 8 0" stroke="#1F1A2E" stroke-width="4" fill="none"/><circle cx="87" cy="180" r="4.500" fill="#1F1A2E"/><circle cx="123" cy="180" r="4.500" fill="#1F1A2E"/><path d="M68 170q14-10 28 0z" fill="#F2BE98"/><path d="M104 170q14-10 28 0z" fill="#D99A72"/>
    <path d="M100 186l-6 14h11z" fill="#CF8A62"/><path d="M86 209q16 8 30-3" stroke="#8C1F1F" stroke-width="4.500" fill="none" stroke-linecap="round"/>
    ${kaart(-20, '7', '#1F1A2E')}${kaart(-10, 'B', '#D8322A')}${kaart(0, 'A', '#D8322A')}${kaart(10, 'A', '#1F1A2E')}${kaart(20, 'A', '#D8322A')}
    <path d="M58 304q2-24 20-24 12 0 12 12v12zM142 304q-2-24-20-24-12 0-12 12v12z" fill="#F2BE98"/><path d="M142 304q-2-24-20-24-4 0-7 2 14 6 14 22z" fill="#D99A72"/>
    <text x="100" y="45" text-anchor="middle" font-family="Abril Fatface" font-size="44" fill="#FFE3A8">Nonna</text><text x="100" y="72" text-anchor="middle" font-family="Abril Fatface" font-size="23" fill="#FFE3A8">speelt vals</text>` },
};
