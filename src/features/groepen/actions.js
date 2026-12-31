// Groepen: een stoel kiezen, de groepschat, een groep maken en het menu. De leden: leden-actions.js. Alles gaat via bron().
import { registerActions, registerAttrs, zeker, eenKeer } from '../../core/actions.js';
import { show, back, naar, closeSheet, topS, keepTop } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { t } from '../../core/i18n/index.js';
import { $ } from '../../core/dom.js';
import { bron, opWijziging } from '../vrienden/bron.js';
import { kiesStoel } from './zaal.js';
import { kies, zetNieuweGroep, zetVink, zetWie } from './nieuw-screen.js';
import { onthoudZaal } from './plaatsnemen.js';
import { magMaken, LEDEN_MAX } from './logic.js';

const open = k => { const d = topS(); return d && d.k === k ? d : null };
/** Koos je iemand die intussen geen vriend meer is, dan staat die niet meer in de lijst, en kun je het vinkje niet meer uitzetten. Dan gaat hij uit je keuze: anders zei
 *  de server elke keer nee. */
function alleenNog(d) { if (d.leden && bron().vrienden().stand === 'ok') { const wie = new Set(kies(d).map(p => p.id)); d.leden = d.leden.filter(id => wie.has(id)) } return d }
/** Het lukte niet: waarom, in een zin. */
export const mis = f => { feedback('fout'); toast(t('groepen.fout.' + f, { n: LEDEN_MAX })) };

// In het echt komen leden, films en berichten later binnen: het open scherm opnieuw tekenen. Typ je een naam of kies je wie erbij komt, dan alleen als jij er niet meer in zit;
// en als er iets aan je vrienden veranderde (wat = 'persoon'), alleen de lijst met wie erbij kan.
opWijziging(wat => {
  const d = topS(), id = d?.groep || d?.id; if (!d || bron().voorbeeld || (wat && wat !== 'persoon')) return;
  const eruit = () => !bron().groep(id).groep; if (d.k === 'nieuweGroep' && !(d.groep && eruit())) return zetWie(alleenNog(d));
  if (!wat && (d.k === 'groep' || d.k === 'nieuweGroep' || (d.k === 'groepMenu' && (!d.hernoem || eruit())))) keepTop();
});
/** Wat er in 'Nieuwe groep' staat. */
const inhoud = d => JSON.stringify([d.naam?.trim(), d.leden]), kan = d => (d.groep ? d.leden.length > 0 : magMaken(d.naam, d.leden));

registerAttrs({
  groep: (b, e, v) => naar({ k: 'groep', id: v }),
  groepMenu: (b, e, v) => show({ k: 'groepMenu', id: v }),
  stoel(b, e, v) { const d = open('groep'); if (!d || d.gekozen === v) return; d.gekozen = v; kiesStoel(bron().groep(d.id).zaal, v); feedback('zaal-stoel') },
  lid(b, e, v) {
    const d = open('nieuweGroep'); if (!d) return;
    const al = d.groep ? bron().groep(d.groep).groep?.leden.length ?? 1 : 1;
    if (!d.leden.includes(v) && al + d.leden.length >= LEDEN_MAX) return toast(t('groepen.vol', { n: LEDEN_MAX }));
    const erbij = !d.leden.includes(v), erna = onthoudZaal();
    d.leden = erbij ? [...d.leden, v] : d.leden.filter(x => x !== v); feedback('zaal-stoel'); zetNieuweGroep(d); erna(erbij ? v : null);
  }
}, { account: 'vrienden' });
registerActions({
  nieuweGroep: () => show(alleenNog({ k: 'nieuweGroep', ...bron().nogTeMaken?.() })),
  groepPlus() { const d = topS(); if (d) show({ k: 'nieuweGroep', groep: d.id }) },
  groepChat() { const d = open('groep'), id = d && bron().groep(d.id).groep?.gesprek; if (id) naar({ k: 'gesprek', id }) },
  groepMeer() { const d = open('groep'); if (!d) return; d.n = (d.n || 20) + 20; bron().meerGroep?.(d.id, d.n); keepTop() },
  groepOpnieuw: () => { const d = open('groep') || open('groepMenu') || open('groepLeden'); if (d) { bron().vernieuw?.(d.id); keepTop() } },
  async groepMaak() {
    const d = open('nieuweGroep'); if (!d || d.bezig || !kan(d)) return;
    d.bezig = true; d.nieuwId ??= crypto.randomUUID(); let r, wat;   // nog eens proberen maakt geen tweede groep
    do { wat = inhoud(d); r = await (d.groep ? bron().voegToe(d.groep, d.leden) : bron().maakGroep({ id: d.nieuwId, naam: d.naam, leden: d.leden })); if (!d.groep && r.id) d.nieuwId = r.id }
    while (!r.fout && topS() === d && inhoud(d) !== wat && kan(d));   // koos je intussen nog iemand, dan hoort die er ook in
    d.bezig = false;
    if (r.fout) { mis(r.fout); if (r.fout === 'geen-vriend') bron().opnieuw?.(); return }   // dan is onze lijst met vrienden oud
    feedback('gelukt'); if (topS() !== d) return;
    if (d.groep) back(); else show({ k: 'groep', id: r.id }, { fresh: true });
  },
  groepNaam() { const d = open('groepMenu'); if (d) { d.hernoem = true; keepTop(); $('#g-hernoem')?.focus() } },
  groepHernoem() {
    const d = open('groepMenu'), naam = $('#g-hernoem')?.value.trim(); if (!d || !naam) return;
    return eenKeer('groep:' + d.id, async () => {
      const r = await bron().hernoem(d.id, naam); if (r.fout) return mis(r.fout);
      d.hernoem = false; d.naam = undefined; if (topS() === d) keepTop();
    });
  },
  groepDemp() {
    const d = open('groepMenu'); if (!d) return;
    return eenKeer('groep:' + d.id, async () => {
      const g = bron().groep(d.id).groep; if (!g) return;
      const aan = !g.gedempt, r = await bron().demp(d.id, aan); if (r.fout) mis(r.fout); else if (topS() === d) { keepTop(); zetVink($('#panel [data-act="groepDemp"]'), aan) }
    });
  },
  /** Eerste tik: uitleg; tweede tik: echt weg. */
  async groepVerlaat() {
    const d = open('groepMenu'); if (!d || d.bezig) return;
    if (!zeker(d, 'zeker')) { keepTop(); return }
    d.bezig = true; const r = await bron().verlaat(d.id); d.bezig = false;
    if (r.fout) return mis(r.fout);
    toast(t('groepen.verlaten')); if (topS() === d) closeSheet();
  }
}, { account: 'vrienden', wacht: ['groepMaak', 'groepHernoem', 'groepDemp', 'groepVerlaat'] });
document.addEventListener('input', e => {
  const d = topS(); if (!d) return;
  if (e.target?.id === 'g-naam' && d.k === 'nieuweGroep') { d.naam = e.target.value; zetNieuweGroep(d) }
  if (e.target?.id === 'g-hernoem') d.naam = e.target.value;
});
// 'Gereed' op het toetsenbord: weg ermee. Bij een nieuwe groep kies je dan wie erbij komt; een andere naam is dan klaar, en bewaren we.
document.addEventListener('keydown', e => {
  const id = e.target?.id; if (e.key !== 'Enter' || e.isComposing || (id !== 'g-naam' && id !== 'g-hernoem')) return;
  e.preventDefault(); e.target.blur(); if (id === 'g-hernoem') $('#panel [data-act="groepHernoem"]')?.click();
});
