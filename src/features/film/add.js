// Een eigen film toevoegen (voor films die niet in de filmlijst of bij TMDB staan).
// Let op: er is nog geen knop naartoe (zie docs/later.md); het sheet heet 'add'.
import { $ } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { keyOf, saveDoc } from '../../core/films.js';
import { openSheet } from '../../core/sheets.js';
import { render } from '../../core/shell.js';

/** desc.titel = voorgestelde titel (bijv. wat je zocht) */
export function drawAdd(desc) {
  openSheet(`<h3 class="mq">${t('film.toevoegenTitel')}</h3><div class="sub">${t('film.toevoegenSub')}</div>
  <label class="lab" for="nt">${t('film.titel')}</label><input class="field" id="nt" type="text" autocomplete="off" value="${esc(desc.titel || '')}" enterkeyhint="done">
  <div class="acts"><button class="btn pri" data-act="addsave">${t('film.toevoegen')}</button><button class="btn ghost" data-act="close">${t('film.annulerenKort')}</button></div>`);
  setTimeout(() => { const i = $('#nt'); if (i) { i.focus(); i.select() } }, 60);
}

/** Bewaar de nieuwe film en open hem. openFilm wordt meegegeven om een kringverwijzing te voorkomen. */
export async function addSave(openFilm) {
  const titel = $('#nt').value.trim(); if (!titel) { $('#nt').focus(); return }
  const id = Date.now();
  const d = { key: keyOf(id), id, t: titel, custom: true, rating: null, watch: false, logs: [] };
  if (await saveDoc(d)) { render(); openFilm(id, { replace: true }) }
}
