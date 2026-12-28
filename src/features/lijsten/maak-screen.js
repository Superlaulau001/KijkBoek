// Nieuwe lijst, en een lijst aanpassen: je ziet het affiche ontstaan. De naam typ je op het affiche zelf, daaronder kies je een kleur en films.
// Het scherm staat vast en alleen de delen die veranderen worden bijgewerkt: zo blijft je cursor staan terwijl er beelden binnenkomen.
import { $, zetHtml, zetRijen, kern } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { openSheet, topS } from '../../core/sheets.js';
import { filmOf } from '../../core/films.js';
import { isTmdb } from '../../core/tmdb/client.js';
import { kopBalk } from '../../ui/balk.js';
import { openScherm } from '../../ui/scherm.js';
import { svg } from '../../ui/icon.js';
import { bigPoster, phHtml } from '../film/parts.js';
import { titelStand, zorgVoor } from '../zoeken/titels.js';
import { beeldHtml } from './affiche.js';
import { KLEUREN, naamStijl } from './affiche-logic.js';
import { itemTitle, listOf } from './logic.js';
import { affiche, begin, stand, treffers, volgendBeeld } from './maak-logic.js';

const schil = d => `${kopBalk({ titel: t(d.lid ? 'lijsten.aanpassen' : 'lijsten.nieuweLijst') })}<div class="lmaak">
  <div class="lmlinks"><div class="laf lmaf"><div id="lmbeeld"></div>
    <label class="aftekst"><b class="lmnaam"><span id="lmspiegel" aria-hidden="true"></span><textarea id="ln" rows="1" maxlength="60" enterkeyhint="done" autocomplete="off" spellcheck="false" placeholder="${t('lijsten.naamLabel')}" aria-label="${t('lijsten.naamLabel')}"></textarea></b><small id="lmaantal" role="status"></small></label>
    <button class="lmander" data-act="lmbeeld" hidden>${t('lijsten.anderBeeld')}</button></div>
    <div class="lmkleuren" role="group" aria-label="${t('lijsten.kleur')}">${Array.from({ length: KLEUREN }, (_, i) => `<button data-lmkleur="${i + 1}" aria-label="${t('lijsten.kleurNr', { n: i + 1 })}"><i style="background:var(--lijst-${i + 1})"></i></button>`).join('')}</div></div>
  <div class="lmfilms"><div id="lmkop"></div><div id="lmuit"></div></div></div>
  <div class="lmdok"><button class="btn pri" data-act="lsave">${t(d.lid ? 'lijsten.klaar' : 'lijsten.maken')}</button></div>`;

const kop = d => (d.zoekt
  ? `<div class="search lmzoek">${svg('browse', 2.2)}<input id="lm-zoek" type="search" placeholder="${t('lijsten.zoekFilm')}" aria-label="${t('lijsten.zoekFilm')}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search"><button data-act="lmzoek" aria-label="${t('lijsten.zoekStop')}">${svg('x', 2.2)}</button></div>`
  : `<h2>${t(d.lid ? 'lijsten.filmsErbij' : 'lijsten.welkeFilms')}</h2><button data-act="lmzoek">${svg('browse', 2.1)}${t('lijsten.zoeken')}</button>`);
/** Welke films er nu staan: [id], en anders waarom er geen staan. */
function keuze(d) {
  const q = d.zoekt ? (d.q || '').trim() : ''; if (!q) return { ids: d.rij, zin: d.rij.length ? '' : t('lijsten.zoekEerst') };
  const s = titelStand(q), ids = treffers(q, s.films); if (ids.length) return { ids, oud: s.oud };
  return { ids, zin: t(!s.klaar ? 'zoeken.zoeken' : s.offline ? 'lijsten.zoekOffline' : s.fout ? 'lijsten.zoekMis' : 'lijsten.geenFilm') };
}
const film = id => { const titel = itemTitle({ id, t: filmOf(id).t }); return `<button class="lmf" data-lmfilm="${esc(id)}">${isTmdb(id) ? bigPoster(id, titel) : phHtml(titel, false)}<span class="lmv">${svg('check', 2.6)}</span><span class="vo">${esc(titel)}</span></button>` };

/** Alles bijwerken wat veranderd is. Het naamveld en het zoekveld blijven staan. */
export function tekenMaken(d = topS()) {
  const s = stand(d); if (!s || !$('#panel .lmaak')) { if (!s) drawLMake(d); return }
  const a = affiche(d), beeld = beeldHtml(a.beeld), erop = new Set(s.items.map(it => String(it.id))), veld = $('#ln');
  const laf = $('#panel .lmaf'), stijl = `--laf:var(--lijst-${a.kleur});${naamStijl(s.naam.trim() || t('lijsten.naamLabel'))}`;
  if (laf.getAttribute('style') !== stijl) laf.setAttribute('style', stijl);
  laf.classList.toggle('kaal', !beeld && s.items.length > 0);
  const html = beeld || (s.items.length ? '' : `<span class="lmleeg">${t('lijsten.tikFilm')}</span>`); zetHtml($('#lmbeeld'), html, kern(html));
  if (veld.value !== s.naam) veld.value = s.naam;
  const spiegel = $('#lmspiegel'), tekst = s.naam || t('lijsten.naamLabel'); if (spiegel.textContent !== tekst) spiegel.textContent = tekst;
  const aantal = s.items.length ? t('lijsten.aantal', { n: s.items.length }) : t('lijsten.nogLeeg'); if ($('#lmaantal').textContent !== aantal) $('#lmaantal').textContent = aantal;
  $('#panel .lmander').hidden = volgendBeeld(d) == null;
  for (const b of document.querySelectorAll('#panel [data-lmkleur]')) b.setAttribute('aria-pressed', +b.dataset.lmkleur === a.kleur);
  $('#panel .lmaak').classList.toggle('zoekt', !!d.zoekt); zetHtml($('#lmkop'), kop(d)); const zoek = $('#lm-zoek'); if (zoek && zoek.value !== (d.q || '')) zoek.value = d.q || '';
  if (d.zoekt) zorgVoor(d.q, () => { if (topS() === d) tekenMaken(d) });
  const { ids, zin, oud } = keuze(d);
  zetRijen($('#lmuit'), zin ? `<p class="lmzin" role="status">${zin}</p>` : `<div class="hscroll lmrij${oud ? ' verouderd' : ''}" data-rij="films"></div>`, { films: ids.map(film) });
  for (const b of document.querySelectorAll('#panel [data-lmfilm]')) b.setAttribute('aria-pressed', erop.has(b.dataset.lmfilm));
}
/** preventScroll: het venster staat dan nog onder het scherm, en WebKit schoof er de hele app voor omhoog. */
export function focusNaam() { const el = $('#ln'), n = el?.value.length; if (!el) return; el.focus({ preventScroll: true }); try { el.setSelectionRange(n, n) } catch (e) { /* nog niet in beeld */ } }

/** Venster 'lmake'. desc: {lid, id, naar: 'naam' = meteen typen, m, rij, naam, zoekt, q} (maak-logic.js) */
export function drawLMake(d) {
  if (d.lid && !listOf(d.lid)) { openScherm({ titel: '' }, `<div class="empty"><b>${t('lijsten.bestaatNiet')}</b></div>`); return }
  begin(d); openSheet(schil(d), { kaal: true, smal: true }); tekenMaken(d);
  if (d.naar === 'naam') { d.naar = ''; focusNaam() }
}
