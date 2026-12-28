// Wat er gebeurt als je in het menu van een lijst tikt (menu.js), en bij 'Kies er een' op de pagina zelf. Je kijklijst doet dit ook (registerLijstSoort).
import { $ } from '../../core/dom.js';
import { registerActions, registerAttrs, zeker } from '../../core/actions.js';
import { show, back, sluit, topS, belowTop, keepTop } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { setSetting } from '../../core/settings.js';
import { feedback } from '../../core/feedback/index.js';
import { kiesEen, volgVan, volgVeld } from './volgorde.js';
import { afficheVan, deleteList, filmsVan, gezien, inList, listOf, listToggle, wijzigLijst } from './logic.js';
import { registerErbij } from './erbij-actions.js';
import { erinVan, tekenErbij } from './screen.js';
import { naarRijen } from './rijen-actions.js';

const PAGINA = ['list', 'kijklijst'];
/** De pagina waar het menu bij hoort: hij staat bovenaan, of net onder het menu. */
const pagina = () => [topS(), belowTop()].find(d => PAGINA.includes(d?.k));
/** Terug naar de pagina, met bovenaan in beeld wat er net veranderde. */
export function naarPagina() {
  if (PAGINA.includes(topS()?.k)) { keepTop(); $('#panel').scrollTop = 0; return }
  const p = pagina(); if (p) { p.sc = 0; sluit() }
}
/** Per soort pagina: kies(desc) → een film-id of null, niets() → de sleutel van de melding als er niets te kiezen is, alles() bij 'Toon alles',
 *  deel(desc) → {a: het affiche, films: [id]} */
const soorten = new Map();
export const registerLijstSoort = (k, soort) => { soorten.set(k, soort) };
registerLijstSoort('list', { kies: d => kiesEen(listOf(d.lid)?.items.map(it => ({ id: it.id, gezien: gezien(it.id) })) || [], d.gekozen), niets: () => 'lijsten.leeg', alles() {},
  deel(d) { const L = listOf(d.lid); return L && { a: afficheVan(L), films: filmsVan(L).map(it => it.id) } } });

/** De film die je er net bij zette in beeld: waar hij staat hangt af van de volgorde. Een lange lijst is niet helemaal getekend, vandaar het begin en het eind apart. */
export function toonErbij(id, volg) {
  const p = $('#panel'); if (volg === 'laatst') p.scrollTop = 0; else if (volg === 'eerst' || volg === 'eigen') p.scrollTop = p.scrollHeight;
  else p.querySelector(`#lfilms [data-open="${CSS.escape(String(id))}"]`)?.scrollIntoView({ block: 'center' });
}
registerErbij('list', { teken(d) { const L = listOf(d.lid); if (L) tekenErbij(d.q, erinVan(L.items)) },
  zet(d, id) { const L = listOf(d.lid); if (!L || inList(L, id)) return; listToggle(L, id); d.gekozen = null; keepTop(); toonErbij(id, volgVan(L)) } });

registerAttrs({
  lvolg(b, e, v) {
    const p = pagina(); if (!p) return; if (v === 'eigen') { naarRijen({ zelf: true }); return }
    if (p.k === 'kijklijst') setSetting('kijkVolg', v); else { const L = listOf(p.lid); if (!L) return; if (volgVan(L) !== v) wijzigLijst(L, { volg: volgVeld(v) }) }
    p.gekozen = null; feedback('lijst-gewijzigd'); naarPagina();
  }
}, { account: 'lijst' });
registerActions({
  lijstMenu: () => show({ k: 'lijstMenu', lid: topS().lid, over: true }),
  /** 'Films erbij': het veld onderin de pagina. */
  lijstTyp() { naarPagina(); $('#lerbij')?.focus({ preventScroll: true }) },
  lijstVolg() { const d = topS(); d.volg = !d.volg; d.confirm = false; keepTop() },
  lijstKies() {
    const p = pagina(), soort = soorten.get(p?.k); if (!soort) return; const id = soort.kies(p); if (id == null) { toast(t(soort.niets())); return }
    p.gekozen = id; feedback('film-gekozen'); naarPagina();
  },
  lijstAlles() { const p = pagina(); if (!p) return; if (p.gekozen == null) soorten.get(p.k).alles(); p.gekozen = null; naarPagina() },
  /** Het plaatje (canvas) wordt pas geladen als je deelt; het zit wel in de offline-lijst van de service worker. */
  async lijstDeel() {
    const p = pagina(), w = soorten.get(p?.k)?.deel(p); if (!w) return;
    try { const { deelAffiche } = await import('./share.js'); await deelAffiche(w.a, w.films) } catch (e) { console.warn('Affiche delen mislukt:', e); toast(t('lijsten.deelMislukt')) }
  },
  ldel() {
    const d = topS(), L = listOf(d.lid); if (!L) return;
    if (!zeker(d, 'confirm')) { keepTop(); return }
    deleteList(L); feedback('lijst-gewijzigd'); toast(t('lijsten.verwijderd', { naam: L.name }));
    if (d.k === 'lijstMenu') sluit(); back();
  }
}, { account: 'lijst' });
