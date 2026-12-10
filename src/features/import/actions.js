// Letterboxd-import starten en de voortgang tonen.
import { $ } from '../../core/dom.js';
import { registerActions } from '../../core/actions.js';
import { show, topS, drawTop, closeSheet } from '../../core/sheets.js';
import { render } from '../../core/shell.js';
import { wantAllDocs } from '../../core/tmdb/meta.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { voortgang } from './screen.js';

const st = { busy: false, done: 0, total: 0, res: null };
const lbBoven = () => topS() && topS().k === 'lb';
const stop = msg => { toast(msg); closeSheet() };

async function importLetterboxd(fileList) {
  if (st.busy) { toast(t('import.bezig')); return }
  Object.assign(st, { busy: true, done: 0, total: 0, res: null }); show({ k: 'lb', st }, { fresh: true });
  try {
    // het verwerken (zip lezen, films zoeken) pas laden als iemand echt importeert
    const { readFiles, collectFilms, matchFilms, saveFilms } = await import('./logic.js');
    let files;
    try { files = await readFiles(fileList) } catch (e) { stop(e.message === 'inflate' ? t('import.zipInflate') : t('import.zipLezen')); return }
    const list = collectFilms(files);
    if (!list) { stop(t('import.geenGegevens')); return }
    st.total = list.length; if (lbBoven()) drawTop();
    await matchFilms(list, () => { st.done++; const pe = $('#lbprog'); if (pe) pe.textContent = voortgang(st.done, st.total) });
    try { st.res = await saveFilms(list) } catch (e) { stop(t('import.mislukt')); return }
    wantAllDocs(); render();
    if (lbBoven()) drawTop(); else toast(t('import.geimporteerd', { n: st.res.films }));
  } finally { st.busy = false }
}

registerActions({ lbimport: () => { $('#lbfile').value = ''; $('#lbfile').click() } });
$('#lbfile').addEventListener('change', e => { const f = [...(e.target.files || [])]; if (f.length) importLetterboxd(f) });
