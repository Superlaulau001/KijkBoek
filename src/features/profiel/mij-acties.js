// Over jou: wat de knoppen doen bij je foto, je naam en je zin. Een foto kies je uit je toestel, dan schuif en knijp je hem op zijn plek.
import { $ } from '../../core/dom.js';
import { registerActions, zeker } from '../../core/actions.js';
import { openBeeld, sluitBeeld } from '../../core/beeld.js';
import { feedback } from '../../core/feedback/index.js';
import { t } from '../../core/i18n/index.js';
import { render } from '../../core/shell.js';
import { show, back, topS, keepTop } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { zetWoorden, zetFoto, haalFotoWeg } from './mij-logic.js';
import { focusVeld, zetStand, zetTeller } from './mij.js';
import { begin, schuif, zoom, vanSchuif } from './uitsnede.js';

// render(false) na het bewaren: het profiel achter het venster laat meteen zien wat je koos
const isTop = k => topS()?.k === k, mis = sleutel => { feedback('fout'); toast(t('profiel.mij.' + sleutel)) };

// ---------- een foto kiezen ----------
/** Eén vast bestandsveld, buiten de schermen. Stond het in het profiel zelf, dan was het weg als er tijdens het kiezen een poster binnenkwam. */
const veld = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', id: 'mij-bestand', hidden: true });
document.body.append(veld);
let vorige = null, opent = false;   // vorige: de foto die je het laatst opende. Ging je terug zonder te kiezen, dan ruimen we hem bij de volgende op
veld.addEventListener('change', async () => {
  const bestand = veld.files?.[0]; veld.value = ''; if (!bestand || opent) return;
  const van = topS(); opent = true; sluitBeeld(vorige); vorige = null;
  try { vorige = await openBeeld(bestand) } catch (e) { console.warn('Foto openen mislukt:', e) }
  opent = false; if (!vorige) return mis('fotoFout');
  if (topS() !== van) return;   // intussen ging je ergens anders heen
  vingers.clear(); show({ k: 'mijfoto', foto: vorige, stand: begin(vorige) });
});

async function opslaan() {
  const d = topS(); if (!isTop('mij') || d.bezig) return;
  d.bezig = true;
  try { await zetWoorden({ naam: $('#mij-naam')?.value, zin: $('#mij-zin')?.value }) }
  catch (e) { console.error('Bewaren mislukt:', e); d.bezig = false; return mis('bewaarFout') }
  feedback('gelukt'); if (topS() === d) back(); render(false);
}

registerActions({
  mij: () => show({ k: 'mij' }),
  mijNaam() { show({ k: 'mij' }); focusVeld('naam') },
  mijZin() { show({ k: 'mij' }); focusVeld('zin') },
  mijFoto: () => veld.click(),
  mijOpslaan: opslaan,
  async mijFotoWeg() {
    const d = topS(); if (!isTop('mij')) return; if (!zeker(d, 'weg')) return keepTop();
    d.weg = false; try { await haalFotoWeg() } catch (e) { console.error('Weghalen mislukt:', e); mis('bewaarFout') }
    if (topS() === d) keepTop(); render(false);
  },
  async mijGoed() {
    const d = topS(); if (!isTop('mijfoto') || d.bezig) return;
    d.bezig = true; keepTop();
    try { await zetFoto(d.foto, d.stand) } catch (e) { console.warn('Foto bewaren mislukt:', e); d.bezig = false; if (topS() === d) keepTop(); return mis('fotoFout') }
    feedback('gelukt'); if (topS() === d) back(); render(false);
  }
}, { account: 'profiel' });

// ---------- typen ----------
const paneel = $('#panel');
paneel.addEventListener('input', e => {
  const d = topS(), el = e.target;
  if (isTop('mij') && el.id === 'mij-naam') d.naam = el.value;   // onthouden, voor als het venster opnieuw getekend wordt
  if (isTop('mij') && el.id === 'mij-zin') { d.zin = el.value; zetTeller(el.value) }
  if (isTop('mijfoto') && el.id === 'mij-grootte') { d.stand = zoom(d.stand, vanSchuif(+el.value, d.foto), d.foto); zetStand(d, false) }
});
paneel.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing || !isTop('mij')) return;
  if (e.target.id === 'mij-naam') { e.preventDefault(); focusVeld('zin') } else if (e.target.id === 'mij-zin') { e.preventDefault(); opslaan() }
});

// ---------- de foto schuiven en knijpen ----------
const vingers = new Map();   // elke vinger (of de muis) op de foto: waar hij nu is
/** Het midden van de vingers, en hoe ver de eerste twee uit elkaar staan. */
function greep() {
  const p = [...vingers.values()], x = p.reduce((s, v) => s + v.x, 0) / p.length, y = p.reduce((s, v) => s + v.y, 0) / p.length;
  return { x, y, uit: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0 };
}
paneel.addEventListener('pointerdown', e => {
  const vlak = isTop('mijfoto') && e.target.closest?.('.mijsnij'); if (!vlak || topS().bezig) return;
  vingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); vlak.setPointerCapture?.(e.pointerId);
});
paneel.addEventListener('pointermove', e => {
  const d = topS(), rond = vingers.has(e.pointerId) && isTop('mijfoto') && !d.bezig && $('.mijrond', paneel); if (!rond) return;
  const was = greep(); vingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const nu = greep(), r = rond.getBoundingClientRect(), maat = r.width || 1;
  d.stand = schuif(d.stand, (nu.x - was.x) / maat, (nu.y - was.y) / maat, d.foto);
  if (was.uit && nu.uit) d.stand = zoom(d.stand, d.stand.z * nu.uit / was.uit, d.foto, (nu.x - r.left) / maat - .5, (nu.y - r.top) / maat - .5);
  zetStand(d);
});
for (const klaar of ['pointerup', 'pointercancel']) paneel.addEventListener(klaar, e => { vingers.delete(e.pointerId) });
const PIJL = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
paneel.addEventListener('keydown', e => {
  const d = topS(), p = PIJL[e.key]; if (!p || !isTop('mijfoto') || !e.target.matches?.('.mijsnij')) return;
  e.preventDefault(); d.stand = schuif(d.stand, p[0] * .04, p[1] * .04, d.foto); zetStand(d);
});
