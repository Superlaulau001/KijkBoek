// Gedeelde bouwstenen voor alle schermen op het canvas.
import { PL } from './plaatjes.mjs'; import FILMS1 from '../bron/films.mjs'; import FILMS2 from '../bron/films2.mjs'; import { readFileSync } from 'node:fs';
export const F = { ...FILMS1, ...FILMS2 };
export const blob = k => { if (!PL[k]) throw new Error('geen plaatje ' + k); return '/_blob/' + PL[k] };
export const THEMA = {
  donker: { id: 'donker', bg: '#050A2E', vlak: '#0B1450', vlak2: '#131F6B', lijn: '#22327F', helder: '#2B3FB0', accent: '#86A8FF', opAccent: '#050A2E', tekst: '#EEF2FF', zacht: '#9DACE3', jij: '#FFD45E', vriend: '#FFFFFF', leeg: '#2F409A', dof: '#6C7DD0', fout: '#FF8F80', rgb: '5,10,46' },
  huidig: { id: 'huidig', bg: '#272C8A', vlak: '#1C2070', vlak2: '#343A9E', lijn: '#4A51B8', helder: '#5058C4', accent: '#FFA877', opAccent: '#20246F', tekst: '#F3F4FF', zacht: '#BCC0F5', jij: '#FFE75E', vriend: '#FFFFFF', leeg: '#6269C6', dof: '#9BA1E8', fout: '#FFB3A5', rgb: '39,44,138' },
};
export const c = r => r.toFixed(1).replace('.', ',');
const P = 'M12 2.6l2.8 5.7 6.3.9-4.55 4.43 1.07 6.27L12 16.95l-5.62 2.95 1.07-6.27L2.9 9.2l6.3-.9z';
/** Vijf sterren op een rij, precies gevuld (4,2 = vier hele en een stukje). */
export const sterren = (r, h, vol, leeg, o = {}) => { const st = o.stap || 24, W = st * 4 + 24, n = Math.floor(r + 1e-6), f = r - n, k = +(r >= 5 ? W : n * st + (f > .001 ? 2.9 + 18.2 * f : 0)).toFixed(2);
  const rij = q => [0, 1, 2, 3, 4].map(i => `<path d="${P}" transform="translate(${i * st} 0)" fill="${q}"></path>`).join('');
  return `<svg viewBox="0 0 ${W} 24" width="${+(W * h / 24).toFixed(1)}" height="${h}" style="display:block;flex:none;${o.css || ''}" ${o.stil ? 'aria-hidden="true"' : `role="img" aria-label="${c(r)} van de 5 sterren"`}>${rij(leeg)}<svg x="0" y="0" width="${k}" height="24" viewBox="0 0 ${k} 24">${rij(vol)}</svg></svg>` };
export const ster = (maat, kleur, css = '') => `<svg viewBox="0 0 24 24" width="${maat}" height="${maat}" fill="${kleur}" style="display:block;flex:none;${css}" aria-hidden="true"><path d="${P}"></path></svg>`;
const I = {
  huis: '<path d="M4 11 12 4.5 20 11v8.5a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"></path>', kompas: '<circle cx="12" cy="12" r="9"></circle><path d="m15.6 8.4-2.2 5-5 2.2 2.2-5z"></path>',
  zoek: '<circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path>', mensen: '<circle cx="9" cy="8.5" r="3.5"></circle><path d="M2.5 20a6.5 6.5 0 0 1 13 0"></path><path d="M16 5.2a3.5 3.5 0 0 1 0 6.6M18 14.2a6.5 6.5 0 0 1 3.500 5.800"></path>',
  ik: '<circle cx="12" cy="8" r="4"></circle><path d="M4.500 20.500a7.500 7.500 0 0 1 15 0"></path>', rechts: '<path d="m9 6 6 6-6 6"></path>', links: '<path d="m15 5-7 7 7 7"></path>', plus: '<path d="M12 5v14M5 12h14"></path>', vink: '<path d="m5 12.500 4.500 4.500L19 7.500"></path>',
  boek: '<path d="M6.500 3.500h11a1 1 0 0 1 1 1v16l-6.500-4-6.500 4v-16a1 1 0 0 1 1-1z"></path>', kaarten: '<rect x="8" y="3.500" width="12" height="16" rx="2.500"></rect><path d="M5 7.500v11A2.500 2.500 0 0 0 7.500 21H15"></path>',
  hart: '<path d="M12 20s-7.500-4.600-7.500-10.200A4.300 4.300 0 0 1 12 7.200a4.300 4.300 0 0 1 7.500 2.600C19.500 15.400 12 20 12 20z"></path>', deel: '<path d="M12 3.500v11M7.500 8 12 3.500 16.500 8"></path><path d="M5 13v5.500A2.500 2.500 0 0 0 7.500 21h9a2.500 2.500 0 0 0 2.500-2.500V13"></path>',
  speel: '<circle cx="12" cy="12" r="9"></circle><path d="M10 8.500v7l6-3.500z"></path>', praat: '<path d="M4 5h16v11H9l-5 4z"></path><path d="M8.500 9.500h7M8.500 12.500h4.500"></path>', dag: '<rect x="3.500" y="5" width="17" height="15.500" rx="2.500"></rect><path d="M3.500 10h17M8 3v4M16 3v4"></path>',
  tandwiel: '<circle cx="12" cy="12" r="3.200"></circle><path d="M12 2.800l1.300 2.600 2.900-.5 .9 2.800 2.800.9-.5 2.900 2.600 1.300-2.600 1.300.5 2.900-2.800.9-.9 2.800-2.900-.5L12 21.800l-1.300-2.600-2.900.5-.9-2.800-2.800-.9.5-2.900L2 11.800l2.600-1.300-.5-2.900 2.800-.9.9-2.800 2.900.5z"></path>',
  pen: '<path d="M4 20l1-4.500L16.500 4 20 7.500 8.500 19z"></path><path d="m14 6.500 3.500 3.500"></path>', opnieuw: '<path d="M4 12a8 8 0 0 1 13.700-5.600L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.700 5.600L4 15M4 20v-5h5"></path>', punten: '<circle cx="5" cy="12" r="1.300"></circle><circle cx="12" cy="12" r="1.300"></circle><circle cx="19" cy="12" r="1.300"></circle>',
};
export const ic = (n, m = 24, o = {}) => { if (!I[n]) throw new Error('icoon ' + n); return `<svg viewBox="0 0 24 24" width="${m}" height="${m}" fill="${o.vul || 'none'}" stroke="currentColor" stroke-width="${o.dik || 1.9}" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex:none;${o.css || ''}" aria-hidden="true">${I[n]}</svg>` };
/** Affiche als plaatje. */
export const af = (k, b, r, css = '') => `<img src="${blob('a-' + k)}" alt="${F[k].t}" width="${b}" height="${Math.round(b * 1.5)}" style="display:block;width:${b}px;height:${Math.round(b * 1.5)}px;object-fit:cover;border-radius:${r}px;${css}">`;
export const afV = (k, r, css = '') => `<img src="${blob('a-' + k)}" alt="${F[k].t}" style="display:block;width:100%;aspect-ratio:2 / 3;object-fit:cover;border-radius:${r}px;${css}">`;
/** Breed filmbeeld. */
export const beeld = (k, css, alt) => `<img src="${blob('b-' + k)}" alt="${alt ?? 'Beeld uit ' + F[k].t}" style="display:block;object-fit:cover;${css}">`;
export const maatje = (s, h, css = '') => { const [f, m] = s.split('-'); const r = MAAT[s]; return `<img src="${blob('m-' + s)}" alt="" width="${Math.round(h * r)}" height="${h}" style="display:block;flex:none;width:${Math.round(h * r)}px;height:${h}px;${css}">` };
const MAAT = JSON.parse(readFileSync(new URL('../beeld/maatjes.json', import.meta.url)));
export const btn = 'border:0;background:none;color:inherit;font:inherit;padding:0;margin:0;cursor:pointer;text-align:left;';
export const a = 'color:inherit;text-decoration:none;';
export const rij = (gap, css = '') => `display:flex;gap:${gap}px;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;${css}`;
/** Kleur per cijfer (vorige ontwerp). */
export const kleurVan = r => { const S = [[10, 217, 74, 69], [40, 236, 104, 85], [50, 242, 116, 95], [60, 245, 158, 74], [65, 245, 194, 74], [70, 217, 214, 79], [75, 142, 219, 108], [80, 79, 214, 168], [85, 82, 207, 214], [90, 92, 200, 245], [95, 122, 184, 250], [100, 154, 168, 255]], v = r * 20; let i = 0; while (i < S.length - 2 && v > S[i + 1][0]) i++; const [p, q] = [S[i], S[i + 1]], t = Math.max(0, Math.min(1, (v - p[0]) / (q[0] - p[0]))); return '#' + [1, 2, 3].map(n => Math.round(p[n] + (q[n] - p[n]) * t).toString(16).padStart(2, '0')).join('') };
export const TRACK = 'linear-gradient(90deg,#D94A45 0%,#EC6855 33.300%,#F2745F 44.400%,#F59E4A 55.600%,#F5C24A 61.100%,#D9D64F 66.700%,#8EDB6C 72.200%,#4FD6A8 77.800%,#52CFD6 83.300%,#5CC8F5 88.900%,#7AB8FA 94.400%,#9AA8FF 100%)';
/** De tabbalk van alle ontwerpen heeft dezelfde vijf tabs; het uiterlijk verschilt. */
export const TABS = [['Start', 'huis'], ['Ontdek', 'kompas'], ['Zoeken', 'zoek'], ['Vrienden', 'mensen'], ['Profiel', 'ik']];
/** Dagboek van Noor (verzonnen): [film, cijfer, dag, maand, weekdag, tekst] */
export const DAG = [
  ['baan', 4.2, 19, 'dec', 'za', 'Ik rook de hele film chloor.'], ['kermis', 3.4, 17, 'dec', 'do', ''], ['okapi', 5, 14, 'dec', 'ma', 'Ik wil ook een parelketting.'], ['zuid', 3.7, 12, 'dec', 'za', 'Vooral het laatste kwartier.'],
  ['hond', 4.5, 8, 'dec', 'di', 'Dinsdag verdient een vervolg.'], ['duif', 4.1, 5, 'dec', 'za', ''], ['perron', 3.6, 2, 'dec', 'wo', 'Tweede keer, nu wel begrepen.'],
  ['radio', 3.9, 28, 'nov', 'za', 'Zet hem aan als het waait.'], ['pim', 2.8, 21, 'nov', 'za', ''], ['regen', 2.5, 13, 'nov', 'vr', 'Precies wat de titel belooft.'], ['zes', 2.2, 8, 'nov', 'zo', ''], ['kamer', 1.5, 1, 'nov', 'zo', 'Ik was liever in de gang gebleven.'],
];
export const cijferVan = k => DAG.find(d => d[0] === k)?.[1];
export const PLOT = 'Een zwemster die al dertig jaar dezelfde baan zwemt, merkt dat iemand anders haar tijd bijhoudt. Een kleine film over routine, chloor en een briefje in kluisje 14.';
/** Heel bestand in het formaat van het canvas. */
export const bestand = (titel, helmet, html, h) => `<!doctype html>
<html lang="nl">
<head>
<meta charset="utf-8">
<title>${titel}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
${helmet}
</helmet>
${html}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":390,"height":${h}}}'>
class Component extends DCLogic {
  renderVals() { return {}; }
}
</script>
</body>
</html>
`;
