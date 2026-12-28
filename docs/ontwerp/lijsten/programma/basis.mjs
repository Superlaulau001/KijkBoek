// Naslag, geen code van de app: de bouwstenen (maten, kleuren, voorbeeldfilms) van het canvas met de drie ontwerpen. Hoort bij ontwerp-c.mjs.
// Gedeelde bouwstenen voor de drie ontwerpen van de lijsten: kleuren, iconen, kop, tabbalk, filmpagina en venster van de app.
import { ICON as APP, STAR_P } from '../../../../src/ui/icon.js';
const ICON = { ...APP, affiche: '<rect x="5" y="3" width="14" height="18" rx="1.8"/><path d="M5 13.5h14M9 17.3h6"/>', volgorde: '<path d="M8 19V5M4.5 8.5 8 5l3.5 3.5M16 5v14M12.5 15.5 16 19l3.500-3.500"/>' };

export const t = { bg: '#0A0E18', vlak: '#111726', vlak2: '#1B2336', helder: '#30426B', lijn: '#232D44', rand: '#66769A', tekst: '#E8ECF5', zacht: '#98A5C0', accent: '#9DB4E3', op: '#0A0E18', jij: '#E9C268', fout: '#F28B80', leeg: '#475679', prand: '#475679', rang: '#5B70A9' };
/** Plaatje op naam; bouw.mjs maakt er het echte adres van. */
export const beeld = k => `@@${k}@@`;
export const ic = (n, m = 24, o = {}) => { if (!ICON[n]) throw new Error('icoon ' + n); return `<svg viewBox="0 0 24 24" width="${m}" height="${m}" fill="${o.vul || 'none'}" stroke="currentColor" stroke-width="${o.dik || 1.9}" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex:none;${o.css || ''}" aria-hidden="true">${ICON[n].replace(/<(\w+)([^>]*?)\/>/g, '<$1$2></$1>')}</svg>` };
export const ster = (m, kleur, css = '') => `<svg viewBox="0 0 24 24" width="${m}" height="${m}" fill="${kleur}" style="display:block;flex:none;${css}" aria-hidden="true"><path d="${STAR_P}"></path></svg>`;
export const knop = (css, inh, o = {}) => `<button type="button"${o.doe ? ` onClick="{{ ${o.doe} }}"` : ''}${o.label ? ` aria-label="${o.label}"` : ''}${o.x ? ' ' + o.x : ''} style="${css}">${inh}</button>`;
export const als = (v, inh, eerst = false) => `<sc-if value="{{ ${v} }}" hint-placeholder-val="{{ ${eerst} }}">${inh}</sc-if>`;
export const elk = (lijst, as, inh, n = 3) => `<sc-for list="{{ ${lijst} }}" as="${as}" hint-placeholder-count="${n}">${inh}</sc-for>`;
/** Verzonnen films. m = minuten, v = maker, k = kleur van de rug, b = bandje erop, c = jouw cijfer */
export const F = {
  bus: ['Nachtbus 88', 2026, 101, 'Ravi Adan', '#2A3F57', '#F0B540', 4.1], kaas: ['De kaasdief', 2026, 88, 'Fleur Brink', '#8E352C', '#F2C255', 0], cactus: ['Cactusfeest', 2025, 94, 'Yara Winter', '#2F6A4C', '#F3DDB4', 0],
  walvis: ['Walvis op zolder', 2026, 107, 'Kofi Sluis', '#7A5A1E', '#3D74BE', 4.4], duif: ['Duif negen', 2025, 92, 'Ayla Demir', '#6F5F27', '#6F90B8', 4.2], kermis: ['Kermis in maart', 2024, 111, 'Teun Vos', '#2F6470', '#D2574B', 3.1],
  hotel: ['Hotel Halfweg', 2025, 118, 'Bo Hendriks', '#1D4F4B', '#E0A088', 3.5], perron: ['Perron 5a', 2026, 96, 'Ilse Vermeer', '#3A2B66', '#EBC05E', 0], okapi: ['Mevrouw Okapi', 2024, 99, 'Yara Winter', '#7C4458', '#F0A9BB', 3.4],
  tornado: ['Tante Tornado', 2026, 90, 'Fleur Brink', '#514890', '#A8D4E4', 0], baan: ['Baan vier', 2025, 104, 'Ilse Vermeer', '#176468', '#E26A58', 3.1], radio: ['Low Tide Radio', 2023, 113, 'Kofi Sluis', '#6A2C56', '#F2A945', 2.8],
  zuid: ['Zuidwester', 2022, 121, 'Teun Vos', '#3B625D', '#F4C430', 2.9], maan: ['Maanpost', 2025, 98, 'Ravi Adan', '#26459A', '#ECE1C0', 2.5], hond: ['Een hond genaamd Dinsdag', 2023, 87, 'Bo Hendriks', '#33694F', '#F1F3EE', 4.1],
  vos: ['Tot de vos komt', 2024, 109, 'Ayla Demir', '#8A4424', '#BFDDEB', 0], thee: ['Theepauze', 2026, 84, 'Bo Hendriks', '#8C4038', '#F6E9E2', 0], saturnus: ['Saturnus slaapt', 2021, 115, 'Ravi Adan', '#4A2A7D', '#F0A35F', 0],
  nonna: ['Nonna speelt vals', 2025, 102, 'Yara Winter', '#7D3D22', '#CFC9E2', 4.6], regen: ['Drie weken regen', 2022, 97, 'Kofi Sluis', '#3E5A8C', '#F2C14C', 0], kamer: ['Kamer zonder nummer', 2024, 106, 'Teun Vos', '#4A2230', '#F1D9A4', 0],
  wol: ['Huis van wol', 2023, 91, 'Fleur Brink', '#8A2C52', '#C9D45A', 0], zes: ['Dubbel zes', 2026, 110, 'Ravi Adan', '#1C5C43', '#F1ECDF', 0], meer: ['Het roze meer', 2021, 93, 'Ayla Demir', '#83406F', '#FAD2B2', 3.8],
  lepels: ['Negen lepels', 2022, 89, 'Ilse Vermeer', '#4D5468', '#EC6E40', 3.7], lange: ['De lange donderdag', 2024, 128, 'Bo Hendriks', '#4B3E9A', '#D3CCF7', 0], kapper: ['De laatste kapper', 2023, 95, 'Kofi Sluis', '#6B3A22', '#F7D9AB', 4.0],
  schaap: ['Schaap acht', 2025, 86, 'Fleur Brink', '#3A47B0', '#EDEEF6', 0], goudvis: ['De goudvis zwijgt', 2026, 100, 'Teun Vos', '#216846', '#EE7A3A', 0],
};
export const FILMS = `const F = ${JSON.stringify(Object.fromEntries(Object.entries(F).map(([k, [ti, j, m, v, kl, b, c]]) => [k, { id: k, t: ti, j, m, v, k: kl, b, c, a: beeld('a-' + k) }])))};
const komma = c => c.toFixed(1).replace('.', ',');
const films = n => n === 1 ? '1 film' : n + ' films';
const gezien = l => l.films.filter(k => F[k].c).length;`;
export const LIJSTEN = [
  ['kijk', 'Kijklijst', 'perron vos lange tornado goudvis kamer saturnus schaap kaas cactus zes thee'], ['regen', 'Voor op een regenachtige zondag', 'regen hotel thee zuid wol radio walvis meer kapper'],
  ['dieren', 'Met dieren', 'okapi hond duif schaap goudvis vos walvis kaas'], ['nog', 'Nog eens kijken', 'kermis bus maan baan radio hond'], ['oma', 'Met oma', 'nonna kapper lepels thee'], ['nacht', 'Speelt zich af in één nacht', 'bus perron kamer vos saturnus'],
].map(([id, naam, f]) => ({ id, naam, films: f.split(' ') }));

// ---- vaste onderdelen van de app ----
const TABS = [['Start', 'zoek'], ['Ontdek', 'ontdek'], ['Zoeken', 'browse'], ['Vrienden', 'sociaal'], ['Profiel', 'profiel']];
export const tabbalk = (op = 'Profiel') => `<nav aria-label="Tabs" style="position:relative;z-index:3;flex:none;display:flex;height:48px;box-sizing:border-box;padding:0 7px;background:${t.bg};border-top:1px solid ${t.lijn}">${TABS.map(([n, i]) => `<button type="button" aria-label="${n}"${n === op ? ' aria-current="page"' : ''} style="flex:1;display:grid;place-items:center;height:48px;margin-top:-1px;box-sizing:border-box;border-top:3px solid ${n === op ? t.accent : 'transparent'};padding-bottom:3px;color:${n === op ? t.tekst : t.zacht}">${ic(i, 25)}</button>`).join('')}</nav>`;
export const kopProfiel = () => `<header style="position:relative;z-index:3;flex:none;box-sizing:border-box;height:88px;padding:10px 16px 0;background:${t.bg}"><div style="display:flex;align-items:center;justify-content:space-between;height:32px;color:${t.zacht}"><button type="button" aria-label="Instellingen" style="display:grid;place-items:center;width:44px;height:44px;margin:-6px -10px">${ic('gear', 24, { dik: 1.6 })}</button><p style="margin:0;font-weight:700;font-size:17px">Noor</p><button type="button" aria-label="Meer" style="display:grid;place-items:center;width:44px;height:44px;margin:-6px -10px">${ic('puntjes', 24, { dik: 1.6 })}</button></div>
<div style="display:flex;height:29px;margin-top:6px;box-sizing:border-box;padding:2px;border-radius:9px;background:${t.vlak2}">${['Profiel', 'Dagboek', 'Films', 'Lijsten'].map((n, i) => `<button type="button"${i === 3 ? ' aria-current="true"' : ''} style="position:relative;flex:1;height:25px;border-radius:7px;text-align:center;font-weight:600;font-size:15px;line-height:25px;color:${i === 3 ? t.tekst : t.zacht};background:${i === 3 ? t.helder : 'transparent'}">${n}${i < 2 ? `<span style="position:absolute;right:0;top:5px;width:1px;height:15px;background:${t.helder}"></span>` : ''}</button>`).join('')}</div></header>`;
/** Kop met terugknop. rechts = een knop, of niets */
export const kopTerug = ({ doe, titel, regel, rechts = '', lijn = true }) => `<header style="position:relative;z-index:3;flex:none;display:flex;align-items:center;gap:2px;box-sizing:border-box;min-height:59px;padding:5px 6px 5px ${doe ? 6 : 20}px;background:${t.bg};${lijn ? `border-bottom:1px solid ${t.lijn}` : ''}">${doe ? knop('flex:none;display:grid;place-items:center;width:44px;height:48px;color:' + t.tekst, ic('back', 26, { dik: 2.2 }), { doe, label: 'Terug' }) : ''}<div style="flex:1;min-width:0"><h1 style="margin:0;font-weight:600;font-size:17px;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${titel}</h1>${regel ? `<p style="margin:0;font-size:15px;line-height:1.3;color:${t.zacht}">${regel}</p>` : ''}</div>${rechts}</header>`;
export const punten = doe => knop(`flex:none;display:grid;place-items:center;width:44px;height:48px;color:${t.zacht}`, ic('puntjes', 24, { dik: 1.6 }), { doe, label: 'Meer over deze lijst' });
/** Hoofdknop (accent) en gewone knop. */
export const hoofdknop = (tekst, doe, css = '') => knop(`display:block;width:100%;min-height:50px;border-radius:8px;background:${t.accent};color:${t.op};font-weight:600;font-size:17px;text-align:center;${css}`, tekst, { doe });
export const gewoon = (inh, doe, css = '') => knop(`display:flex;align-items:center;justify-content:center;gap:9px;min-height:50px;box-sizing:border-box;padding:0 14px;border-radius:8px;background:${t.vlak2};color:${t.tekst};font-weight:600;font-size:17px;${css}`, inh, { doe });
/** De filmpagina van Baan vier, zoals die in de app staat. Alleen het stuk dat je boven een venster ziet. */
export const filmpagina = doe => `<div style="position:absolute;inset:0;display:flex;flex-direction:column;background:${t.bg}"><div style="position:relative;flex:1;min-height:0;overflow:hidden"><img src="${beeld('b-baan')}" alt="Beeld uit Baan vier" style="position:absolute;left:0;top:0;width:390px;height:300px;object-fit:cover;object-position:52% 50%"><div style="position:absolute;left:0;top:150px;width:390px;height:151px;background:linear-gradient(rgba(10,14,24,0),#0A0E18)"></div>
<button type="button" aria-label="Terug" style="position:absolute;left:14px;top:12px;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:rgba(10,14,24,.6);color:${t.tekst}">${ic('back', 26, { dik: 2.2 })}</button>
${knop(`position:absolute;left:157px;top:216px;display:flex;flex-direction:column;align-items:center;justify-content:center;width:76px;height:76px;border-radius:50%;background:${t.jij};color:${t.op};font-weight:600;font-size:20px;line-height:1.1;box-shadow:0 8px 24px rgba(0,0,0,.5)`, `${ster(15, t.op)}3,1`, { doe, label: 'Wat wil je met Baan vier doen? Jouw cijfer is 3,1' })}
<div style="position:absolute;left:20px;right:20px;top:308px;text-align:center"><h1 style="margin:0;font-weight:700;font-size:48px;line-height:1.1">Baan vier</h1><p style="margin:10px 0 0;color:${t.zacht}">2025, 1 uur en 44 minuten</p><p style="margin:2px 0 0;color:${t.zacht}">Van <span style="color:${t.tekst};font-weight:500">Ilse Vermeer</span></p></div>
<p style="position:absolute;left:20px;right:20px;top:434px;margin:0;line-height:1.4">Een zwemster van zeventig traint elke ochtend om vijf uur. Niemand weet waarvoor.</p></div>${tabbalk('Zoeken')}</div>`;
/** Venster van onder in beeld, met een waas over de pagina. */
export const venster = (inh, { dicht, hoog = '', pad = '0 0 20px' } = {}) => `<div style="position:absolute;inset:0;z-index:10;display:flex;flex-direction:column;justify-content:flex-end">${knop('position:absolute;inset:0;width:100%;background:rgba(0,0,0,.7)', '', { doe: dicht, label: 'Sluiten' })}<div role="dialog" aria-modal="true" class="op" style="position:relative;box-sizing:border-box;${hoog ? `height:${hoog};` : ''}padding:${pad};border-radius:24px 24px 0 0;background:${t.bg}"><div style="display:grid;place-items:center;height:26px"><span style="width:40px;height:5px;border-radius:3px;background:${t.zacht}"></span></div>${inh}</div></div>`;
/** Regel in een menu: icoon in accent, tekst ernaast. */
export const regel = (icoon, tekst, doe, kleur = t.tekst, ickleur = t.accent) => knop(`display:flex;align-items:center;gap:16px;width:100%;min-height:50px;padding:0 20px;color:${kleur}`, `<span style="color:${ickleur}">${ic(icoon, 24)}</span><span>${tekst}</span>`, { doe });
export const cijferchip = v => `<span style="position:absolute;left:4px;top:4px;display:flex;align-items:center;gap:2px;padding:2px 5px;border-radius:4px;background:rgba(10,14,24,.66);color:#fff;font-weight:600;font-size:13px;line-height:1.2">${ster(10, t.accent)}{{ ${v} }}</span>`;
export const poster = (src, alt, b, css = '') => `<img src="${src}" alt="${alt}" style="display:block;flex:none;box-sizing:border-box;width:${b}px;height:${b * 1.5}px;object-fit:cover;border:.7px solid ${t.prand};border-radius:5px;background:${t.vlak2};${css}">`;

/** Melding onderin: wit vlak met donkere letters, zoals in de app. */
export const melding = () => `<sc-if value="{{ melding }}" hint-placeholder-val="{{ false }}"><div role="status" class="op" style="position:absolute;z-index:20;left:20px;right:20px;bottom:62px;box-sizing:border-box;padding:13px 16px;border-radius:10px;background:#E8ECF5;color:#0A0E18;font-weight:500;font-size:15px;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.5)">{{ melding }}</div></sc-if>`;
/** De letterbreedte schatten, om te weten hoe groot een naam mag worden. */
export const PASSEN = `const breedte = (w, m) => [...w].reduce((n, c) => n + ('iljtfrI1.,’'.includes(c) ? .34 : 'mwMW'.includes(c) ? .86 : /[A-Z]/.test(c) ? .68 : .565), 0) * m;
const passen = (naam, b, maten) => { for (const [m, max] of maten) { let r = 1, x = 0, ok = true; for (const w of naam.split(' ')) { const l = breedte(w, m); if (l > b) { ok = false; break; } if (x && x + .26 * m + l > b) { r++; x = l; } else x += (x ? .26 * m : 0) + l; } if (ok && r <= max) return [m, r]; } return maten[maten.length - 1]; };`;
/** Wat elk ontwerp kan: een melding tonen die vanzelf weggaat. */
export const MELD = `meld(tekst) { clearTimeout(this.klok); this.setState({ melding: tekst }); this.klok = setTimeout(() => this.setState({ melding: '' }), 2400); }
  componentWillUnmount() { clearTimeout(this.klok); }`;
export const wortel = inh => `<div style="position:relative;width:390px;height:844px;overflow:hidden;background:${t.bg};color:${t.tekst};font-family:system-ui,'Segoe UI Variable Text','Segoe UI',sans-serif;font-size:17px;line-height:1.35;-webkit-font-smoothing:antialiased">${inh}</div>`;
export const laag = (inh, css = '') => `<div style="position:absolute;inset:0;display:flex;flex-direction:column;${css}">${inh}</div>`;
/** Heel bestand in het formaat van het canvas. */
export const bestand = ({ titel, stijl = '', html, logica }) => `<!doctype html>
<html lang="nl">
<head>
<meta charset="utf-8">
<title>${titel}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<style>
body{margin:0;background:${t.bg}}
a{color:${t.accent};text-decoration:none}a:hover{color:${t.tekst}}
button{border:0;margin:0;padding:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
input,textarea{margin:0;padding:0;border:0;background:none;color:inherit;font:inherit;border-radius:0;outline:0}
input::placeholder,textarea::placeholder{color:${t.zacht};opacity:1}
button:focus-visible,a:focus-visible{outline:3px solid ${t.accent};outline-offset:-3px}
input:focus,textarea:focus{box-shadow:0 2px 0 ${t.accent}}.veld input:focus,.lijnveld input:focus{box-shadow:none}.veld:focus-within{box-shadow:0 0 0 2px ${t.accent}}.lijnveld:focus-within{border-color:${t.accent}!important}
.rol{scrollbar-width:none}.rol::-webkit-scrollbar{display:none}
@keyframes op{from{transform:translateY(60px);opacity:0}}.op{animation:op .28s cubic-bezier(.2,.8,.2,1)}
${stijl}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style>
</helmet>
${wortel(html)}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":390,"height":844}}'>
${logica}
</script>
</body>
</html>
`;
