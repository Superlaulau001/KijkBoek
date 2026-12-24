// Feature makers (flags.makersBeheer): Laurens zet hier zelf makers op Ontdek, vanaf zijn iPhone. Alleen voor een beheerder; de server controleert dat
// bij elk verzoek zelf. Plan en keuzes: docs/plan-makers-scherm.md.
import './style.css';
import { flags } from '../../flags.js';
import { $ } from '../../core/dom.js';
import { registerSheet } from '../../core/router.js';
import { registerActions, registerAttrs, zeker } from '../../core/actions.js';
import { show, back, topS, keepTop, stapel, zetStapel } from '../../core/sheets.js';
import { markStale, render } from '../../core/shell.js';
import { addTexts } from '../../core/i18n/index.js';
import { bijUitloggen } from '../../core/sessie.js';
import { feedback } from '../../core/feedback/index.js';
import { toast } from '../../core/toast.js';
import { openBeeld, sluitBeeld, knip } from '../../core/beeld.js';
import { registerSettingsPart } from '../instellingen/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { laad, werkstuk, gooiWeg, zetVeld, zetToestemming, zetBeeld, mist, klopt, slaOp, vanOntdek, verwijder, kiesWeek, vrij, eigenWeek, vergeetMakers } from './logic.js';
import { MAAT, beginVak, binnen, maakGroot, gezichtStuk, fotoStuk, filmStuk, teKlein } from './maat.js';
import { makersBlok, drawMakers, drawMakerKies, hertekenLijst, foutTekst, naam, tk } from './screen.js';
import { drawMakerForm, zetFoutWeg } from './formulier.js';
import { drawMakerGezicht, drawMakerPlaatsen, zetKader } from './plaatsen.js';

addTexts('nl', nl, 'makers'); addTexts('en', en, 'makers');
bijUitloggen(vergeetMakers);
registerSheet('makers', drawMakers);
registerSheet('makerKies', drawMakerKies);
registerSheet('makerForm', drawMakerForm);
registerSheet('makerGezicht', drawMakerGezicht);
registerSheet('makerPlaatsen', drawMakerPlaatsen);
registerSettingsPart('acties', makersBlok);

const ververs = () => laad().then(hertekenLijst);
const isTop = (...soorten) => soorten.includes(topS()?.k);
/** Het bovenste scherm opnieuw, als dat nog dit scherm is. */
const teken = d => { if (topS() === d) keepTop() };
/** Terug naar de lijst: alles van deze maker van de stapel. */
function naarLijst() { const rij = stapel(), over = rij.filter(d => !['makerForm', 'makerGezicht', 'makerPlaatsen', 'makerKies'].includes(d.k)); if (over.length !== rij.length && over.length) zetStapel(over); hertekenLijst() }
/** Werk op de server, met 'Bezig…' op de knop. Lukt het niet, dan staat het erbij; heb je het scherm intussen gesloten, dan komt er een melding. */
async function doe(d, werk, gelukt) {
  if (d.bezig) return;
  Object.assign(d, { bezig: true, fout: null }); teken(d);
  const r = await werk(); d.bezig = false;
  if (r.fout) { feedback('fout'); if (topS() === d) { d.fout = r.fout; keepTop() } else toast(foutTekst(r.fout)); return }
  feedback('gelukt'); if (flags.ontdekNieuw) { markStale('ontdek'); render(false) }
  if (gelukt) toast(gelukt); naarLijst();
}
const formulier = id => show({ k: 'makerForm', m: werkstuk(id) });

registerActions({
  mkrOpen() { show({ k: 'makers' }); ververs() },
  mkrLaad() { ververs() },
  mkrNieuw: () => formulier(''),
  mkrMeer() { const d = topS(); if (isTop('makerForm')) { d.meer = !d.meer; keepTop() } },
  mkrEerst() { const d = topS(); if (isTop('makerForm')) { d.fout = 'toestemming'; feedback('fout'); keepTop(); $('#mkr-toestemming')?.scrollIntoView?.({ block: 'center' }) } },
  mkrBekijk() {
    const d = topS(); if (!isTop('makerForm') || d.bezig || d.openen) return;
    const m = d.m, nog = mist(m), nee = klopt(m); d.fout = nog.length ? nog : nee || null;
    if (nee === 'leeftijd' || nee === 'link' || nee === 'vraag') d.meer = true;
    if (d.fout) { feedback('fout'); return keepTop() }
    const eigen = eigenWeek(m.id), open = vrij(); show({ k: 'makerPlaatsen', m, eigen, vrij: open, week: eigen || m.opOntdek ? '' : open[0] });
  },
  mkrPlaats() { const d = topS(); if (isTop('makerPlaatsen')) doe(d, () => slaOp(d.m, { plaatsen: true, week: d.week }), tk(d.m.opOntdek ? 'opgeslagen' : 'geplaatst', { naam: naam(d.m) })) },
  mkrLater() { const d = topS(); if (isTop('makerPlaatsen', 'makerForm')) doe(d, () => slaOp(d.m), tk('bewaard')) },
  mkrEraf() { const d = topS(); if (isTop('makerForm')) doe(d, () => vanOntdek(d.m), tk('isEraf', { naam: naam(d.m) })) },
  mkrWeg() { const d = topS(); if (!isTop('makerForm') || d.bezig) return; if (!zeker(d, 'zeker')) return keepTop(); doe(d, () => verwijder(d.m), tk('isWeg', { naam: naam(d.m) })) },
  mkrGooi() { const d = topS(); if (!isTop('makerForm') || d.bezig) return; if (!zeker(d, 'gooi')) return keepTop(); gooiWeg(d.m); naarLijst() },
  mkrLeeg() { const d = topS(); if (isTop('makerKies')) doe(d, () => kiesWeek(d.maandag, null)) },
  async mkrGoed() {
    const d = topS(); if (!isTop('makerGezicht') || d.bezig) return;
    d.bezig = true; keepTop(); const { stuk, maat } = fotoStuk(d.vak, d.foto);
    try { const groot = await knip(d.foto, stuk, maat), klein = await knip(d.foto, gezichtStuk(d.vak, d.foto), MAAT.klein); zetBeeld(d.m, 'foto', groot); zetBeeld(d.m, 'foto_klein', klein) }
    catch (e) { console.warn('Foto knippen mislukt:', e); d.bezig = false; teken(d); return nietGelukt() }
    sluitBeeld(d.foto); if (topS() === d) back();
  }
}, { account: 'profiel' });
registerAttrs({
  mkrMaker: (b, e, id) => formulier(id),
  mkrWeek: (b, e, maandag) => show({ k: 'makerKies', maandag }),
  mkrKies(b, e, id) { const d = topS(); if (isTop('makerKies')) doe(d, () => kiesWeek(d.maandag, id)) }
}, { account: 'profiel' });

// ---------- typen, aanvinken en foto's kiezen ----------
const paneel = $('#panel'), nietGelukt = () => { feedback('fout'); toast(tk('fout.foto')) };
paneel.addEventListener('input', e => {
  const d = topS(), el = e.target;
  if (d?.k === 'makerGezicht' && el.id === 'mkr-grootte') { d.vak = maakGroot(d.vak, +el.value, d.foto); return zetKader(d) }
  if (d?.k !== 'makerForm' || !el.name) return;
  zetVeld(d.m, el.name, el.value); if (d.fout) { d.fout = null; zetFoutWeg() }
});
paneel.addEventListener('change', e => {
  const d = topS(), el = e.target;
  if (el.id === 'mkr-week' && d?.k === 'makerPlaatsen') d.week = el.value;
  if (d?.k !== 'makerForm') return;
  if (el.id === 'mkr-toestemming') { zetToestemming(d.m, el.checked); d.fout = null; keepTop() }
  if (el.dataset.mkrFoto && el.files?.[0]) { const bestand = el.files[0]; el.value = ''; kiesFoto(d, el.dataset.mkrFoto, bestand) }
});
/** Een foto van de maker gaat eerst naar het scherm met het kader. Een beeld uit de film knippen we meteen. */
let vorige = null;   // de foto die je het laatst opende: ging je terug zonder te kiezen, dan ruimen we hem bij de volgende op
async function kiesFoto(d, soort, bestand) {
  if (d.openen) return;
  sluitBeeld(vorige); vorige = null;
  d.openen = soort; d.fout = null; keepTop(); let foto = null, beeld = null;
  try { foto = await openBeeld(bestand); if (soort === 'beeld') { const { stuk, maat } = filmStuk(foto); beeld = await knip(foto, stuk, maat) } }
  catch (e) { console.warn('Foto openen mislukt:', e); sluitBeeld(foto); foto = null; nietGelukt() }
  d.openen = null;
  if (beeld) { zetBeeld(d.m, 'beeld', beeld); if (teKlein('film', foto)) toast(tk('kleinBeeld')); sluitBeeld(foto) }
  if (beeld || !foto || topS() !== d) { if (!beeld) sluitBeeld(foto); return teken(d) }
  vorige = foto; show({ k: 'makerGezicht', m: d.m, foto, vak: beginVak(foto) });
}

// ---------- het kader schuiven: met een vinger of de muis, of met de pijltjes ----------
let sleep = null;
paneel.addEventListener('pointerdown', e => {
  const vlak = e.target.closest?.('.mkrsnij'), d = topS(); if (!vlak || d?.k !== 'makerGezicht' || sleep) return;
  const r = vlak.getBoundingClientRect(); sleep = { id: e.pointerId, d, x: e.clientX, y: e.clientY, vak: d.vak, r }; vlak.setPointerCapture?.(e.pointerId);
});
paneel.addEventListener('pointermove', e => {
  if (sleep?.id !== e.pointerId) return; const { d, x, y, vak, r } = sleep;
  d.vak = binnen({ ...vak, x: vak.x + (e.clientX - x) / r.width, y: vak.y + (e.clientY - y) / r.height }, d.foto); zetKader(d);
});
for (const klaar of ['pointerup', 'pointercancel']) paneel.addEventListener(klaar, e => { if (sleep?.id === e.pointerId) sleep = null });
// Enter = het volgende veld. iOS heeft daar zelf een pijltje voor, maar dat staat uit zodra het volgende veld achter het toetsenbord zit.
paneel.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.shiftKey || e.isComposing || topS()?.k !== 'makerForm' || !e.target.name) return;
  // de titel vóór de minuten: het cijferblok van de iPhone heeft geen Enter, dus vanaf de minuten kom je niet verder
  const alle = [...paneel.querySelectorAll('[name]')], i = alle.findIndex(x => x.name === 'film.minuten');
  const velden = [...alle.slice(0, i), alle[i + 1], alle[i], ...alle.slice(i + 2)], volgende = velden[velden.indexOf(e.target) + 1];
  e.preventDefault(); if (volgende) volgende.focus(); else e.target.blur();
});
const PIJL = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
paneel.addEventListener('keydown', e => {
  const d = topS(), p = PIJL[e.key]; if (!p || d?.k !== 'makerGezicht' || !e.target.matches?.('.mkrkader')) return;
  e.preventDefault(); d.vak = binnen({ ...d.vak, x: d.vak.x + p[0] * .02, y: d.vak.y + p[1] * .02 }, d.foto); zetKader(d);
});
