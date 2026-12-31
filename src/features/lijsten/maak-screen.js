// Een nieuwe lijst: bovenaan typ je de naam, daaronder komen je films, genummerd, en op de volgende lege plek typ je de volgende. Rechtsboven staat 'Maken'.
// Ook het kleine venster 'Naam wijzigen'. Alleen wat verandert wordt bijgewerkt: zo blijft je cursor staan terwijl er posters binnenkomen.
import { $, zetHtml, zetRijen, kern } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { openSheet, refreshSheet, topS } from '../../core/sheets.js';
import { kopBalk } from '../../ui/balk.js';
import { openScherm } from '../../ui/scherm.js';
import { svg } from '../../ui/icon.js';
import { zorgVoor } from '../zoeken/titels.js';
import { listOf } from './logic.js';
import { aanbod, begin, zonderVerwijderde } from './maak-logic.js';
import { metMaker } from './erbij-logic.js';
import { klein, typVeld, vondstHtml, vondstRijen } from './erbij-screen.js';
import { erinVan } from './screen.js';

const TREFFERS = 8;
/** De naam, groot. Een lange naam loopt door op de volgende regel: data-naam bepaalt hoe hoog het vak is (maak.css). */
const naamVeld = enter => `<label class="lnaamveld"><textarea id="ln" rows="1" maxlength="60" enterkeyhint="${enter}" autocomplete="off" spellcheck="false" placeholder="${t('lijsten.naamLabel')}" aria-label="${t('lijsten.naamLabel')}"></textarea></label>`;
export function zetNaam(naam) { const v = $('#ln'), vak = v.parentElement; if (v.value !== naam) v.value = naam; if (vak && vak.dataset.naam !== naam) vak.dataset.naam = naam }
/** preventScroll: het venster staat dan nog onder het scherm, en WebKit schoof er de hele app voor omhoog. */
export function focusNaam() { const el = $('#ln'), n = el?.value.length; if (!el) return; el.focus({ preventScroll: true }); try { el.setSelectionRange(n, n) } catch (e) { /* nog niet in beeld */ } }

const schil = () => `${kopBalk({ rechts: `<button class="lrklaar" data-act="lsave">${t('lijsten.maak')}</button>` })}<div class="lmaak"><h1 class="vo">${t('lijsten.nieuweLijst')}</h1>${naamVeld('next')}
  <p id="lmaantal" role="status"></p><div id="lmfilms"></div><div class="lmin"><span class="lrnr" id="lmnr" aria-hidden="true"></span>${typVeld(t('lijsten.typFilm'))}</div><div id="lmuit"></div></div>`;
function film(it, i) {
  const f = metMaker(it.id), titel = esc(f.t);
  return `<li class="lmrij"><span class="lrnr" aria-hidden="true">${i + 1}</span>${klein(f)}<span class="lvt"><b>${titel}</b>${f.onder ? `<small>${esc(f.onder)}</small>` : ''}</span><button class="lrx" data-lmweg="${esc(it.id)}" aria-label="${t('lijsten.haalUit', { t: titel })}">${svg('x')}</button></li>`;
}
/** Zolang je niets typt: films om meteen op te tikken. */
function voorstel(d) { const { zin, ids } = aanbod(d); return ids.length ? `<p class="lmof">${t(zin)}</p><div class="lvonden">${vondstRijen(ids)}</div>` : '' }
const zetTekst = (el, tekst) => { if (el.textContent !== tekst) el.textContent = tekst };

/** Alles bijwerken wat veranderd is. De naam en het veld waarin je typt blijven staan. */
export function tekenMaken(d = topS()) {
  if (!$('#panel .lmaak')) { drawLMake(d); return } zonderVerwijderde(d);
  const { naam, items } = d.m, n = items.length, q = d.q || '', veld = $('#lerbij'); zetNaam(naam);
  zetTekst($('#lmaantal'), n ? t('lijsten.aantal', { n }) : t('lijsten.nogLeeg')); zetTekst($('#lmnr'), String(n + 1)); $('#panel .lmaak').dataset.cijfers = Math.min(4, String(n + 1).length);
  zetRijen($('#lmfilms'), '<ol class="lmrijen" data-rij="films"></ol>', { films: items.map(film) });
  if (veld.value !== q) veld.value = q; if (q.trim()) zorgVoor(q, refreshSheet);
  const html = q.trim() ? vondstHtml(q, erinVan(items), TREFFERS) : voorstel(d); zetHtml($('#lmuit'), html, kern(html)); maakPlek();
}
/** Typ je een film, dan horen er ook een paar treffers onder het veld in beeld te staan, boven het toetsenbord. */
export function maakPlek() {
  const veld = $('#lerbij'), p = $('#panel'); if (document.activeElement !== veld || !$('#panel .lmaak')) return;
  const r = veld.getBoundingClientRect(), nodig = r.bottom + 232 - p.getBoundingClientRect().bottom, kan = r.top - $('#panel .kopbalk').getBoundingClientRect().bottom - 8; if (nodig > 0 && kan > 0) p.scrollTop += Math.min(nodig, kan);
}
/** Venster 'lmake'. desc: {id, m, q} (maak-logic.js) */
export function drawLMake(d) { const nieuw = !d.m; begin(d); openSheet(schil(), { kaal: true, smal: true }); tekenMaken(d); if (nieuw && !d.m.naam) focusNaam() }

/** Venster 'lijstNaam', over de pagina van de lijst. desc: {lid, naam, eerst: hoe hij heette toen je begon, hier: hoe hij volgens dit venster heet, getypt: naam is nog niet
 *  bewaard}. Hernoemde je hem intussen op een ander toestel, dan staat die naam er, behalve over wat je net typte heen. */
export function drawNaam(d) {
  const L = listOf(d.lid); if (!L) { openScherm({ titel: '' }, `<div class="empty"><b>${t('lijsten.bestaatNiet')}</b></div>`); return }
  const nieuw = d.naam == null; if (nieuw || (!d.getypt && L.name !== d.hier)) d.naam = d.eerst = d.hier = L.name;
  openSheet(`<div class="lnaam"><h2>${t('lijsten.naamWijzigen')}</h2>${naamVeld('done')}<button class="btn pri" data-act="lnaamKlaar">${t('lijsten.klaar')}</button></div>`); zetNaam(d.naam); if (nieuw) focusNaam();
}
