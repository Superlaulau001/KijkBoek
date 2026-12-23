// De twee cirkels van Samen: hoeveel films alleen jij zag, alleen je vriend en jullie allebei. De maten komen uit cirkels().
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { persoonKleur } from '../../ui/avatar.js';
import { cirkels, BREED } from './samen-logic.js';

const tk = (k, v) => t('vrienden.sam.' + k, v), LETTER = 8.6;   // zo breed is een letter van 16 ongeveer
const n1 = x => Math.round(x * 10) / 10;
const kort = (naam, breed) => { const past = Math.max(3, Math.floor(breed / LETTER)); return naam.length > past ? naam.slice(0, past - 1) + '…' : naam };

/** Het gedeelde stuk: een lens, of de hele kleinste cirkel als die in de andere ligt. */
function gedeeld({ a, b, lens }) {
  if (!lens) return '';
  const rand = 'class="cdeel"';
  if (lens === 'a' || lens === 'b') { const c = lens === 'a' ? a : b; return `<circle cx="${n1(c.x)}" cy="0" r="${n1(c.r)}" ${rand}/>` }
  return `<path d="M${n1(lens.x)} ${n1(lens.y1)}A${n1(a.r)} ${n1(a.r)} 0 ${+(lens.x < a.x)} 1 ${n1(lens.x)} ${n1(lens.y2)}A${n1(b.r)} ${n1(b.r)} 0 ${+(lens.x > b.x)} 1 ${n1(lens.x)} ${n1(lens.y1)}z" ${rand}/>`;
}
const getal = (d, regels) => (d.binnen ? `<text x="${n1(d.x)}" y="7" class="cn">${d.n}</text>${regels.map((r, i) => `<text x="${n1(d.x)}" y="${28 + i * 18}">${esc(r)}</text>`).join('')}` : '');

/** Terwijl de films van een ander laden. */
export const legeCirkels = `<div class="cirkels leeg" aria-hidden="true"><svg viewBox="0 -112 ${BREED} 224"><circle cx="128" cy="0" r="108"/><circle cx="262" cy="0" r="108"/></svg></div>`;

/** som = {jij, allebei, ander} (samenVan), p = de vriend. */
export function cirkelsHtml(som, p) {
  const c = cirkels(som), naam = p.naam;
  if (!c) return `<p class="cniets">${som.jij + som.allebei ? esc(tk('anderNiets', { naam })) : tk('jijNiets')}</p>`;
  const y = c.hoog / 2, D = c.delen, lens = c.lens && c.lens.x != null ? { ...c.lens, y1: c.lens.y1 - y, y2: c.lens.y2 - y } : c.lens;
  const los = [[D.jij, 'var(--kleur-jij)', tk('alleenJij')], [D.allebei, 'var(--kleur-ander)', tk('allebei')], [D.ander, persoonKleur(p), tk('alleenWie', { naam })]].filter(([d]) => d.n && !d.binnen);
  return `<div class="cirkels" style="--c:${persoonKleur(p)}"><svg viewBox="0 ${-y} ${BREED} ${c.hoog}" role="img" aria-label="${esc(tk('cirkels', { n: som.allebei, j: som.jij, a: som.ander, naam }))}">
    <circle cx="${n1(c.a.x)}" cy="0" r="${n1(c.a.r)}" class="cjij"/><circle cx="${n1(c.b.x)}" cy="0" r="${n1(c.b.r)}" class="cander"/>${c.lens === 'a' ? `<circle cx="${n1(c.a.x)}" cy="0" r="${n1(c.a.r)}" class="cjij"/>` : ''}${gedeeld({ ...c, lens })}
    ${getal(D.jij, [tk('alleenJij')])}${getal(D.allebei, [tk('allebei')])}${getal(D.ander, [tk('alleen'), kort(naam, D.ander.breed - 16)])}</svg>
    ${los.length ? `<ul class="clegenda" aria-hidden="true">${los.map(([d, kleur, wie]) => `<li><i style="background:${kleur}"></i>${esc(tk('legenda', { n: d.n, wie }))}</li>`).join('')}</ul>` : ''}</div>
    ${som.allebei ? '' : `<p class="cniets">${tk('nietsSamen')}</p>`}`;
}
