// Een eigen film toevoegen (voor films die niet bij TMDB staan).
// Het sheet heet 'add'; de knop staat in Zoeken als er niets gevonden is.
import { $ } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { eenKeer } from '../../core/actions.js';
import { keyOf, saveDoc } from '../../core/films.js';
import { openSheet } from '../../core/sheets.js';
import { render } from '../../core/shell.js';

const MAX_TITEL = 300;   // net als op de server: een langere titel komt daar nooit aan
/** desc.titel = voorgestelde titel (bijv. wat je zocht) */
export function drawAdd(desc) {
  openSheet(`<h3 class="mq">${t('film.toevoegenTitel')}</h3><div class="sub">${t('film.toevoegenSub')}</div>
  <label class="lab" for="nt">${t('film.titel')}</label><input class="field" id="nt" type="text" autocomplete="off" maxlength="${MAX_TITEL}" value="${esc((desc.titel || '').slice(0, MAX_TITEL))}" enterkeyhint="done">
  <div class="acts"><button class="btn pri" data-act="addsave">${t('film.toevoegen')}</button><button class="btn ghost" data-act="close">${t('film.annulerenKort')}</button></div>`);
  setTimeout(() => { const i = $('#nt'); if (i && document.activeElement !== i) { i.focus({ preventScroll: true }); i.select() } }, 60);   // typte je al (het venster kreeg een andere maat), dan niet
}

/** Bewaar de nieuwe film en open hem. openFilm wordt meegegeven om een kringverwijzing te voorkomen. Een dubbeltik terwijl het bewaren loopt: één film. */
export const addSave = openFilm => eenKeer('addsave', async () => {
  const titel = $('#nt').value.trim().slice(0, MAX_TITEL); if (!titel) { $('#nt').focus({ preventScroll: true }); return }
  const id = Date.now();
  const d = { key: keyOf(id), id, t: titel, custom: true, rating: null, watch: false, logs: [] };
  if (await saveDoc(d)) { render(); openFilm(id, { replace: true }) }
});
