// Kijklijst: 'Wat zal ik kijken?' en de schakelaar 'Mijn diensten'.
import { $ } from '../../core/dom.js';
import { registerActions } from '../../core/actions.js';
import { show, keepTop, stackSize, topS } from '../../core/sheets.js';
import { S } from '../../core/shell.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { openFilm } from '../film/actions.js';
import { pickRandom, dienstenOnbekend } from './logic.js';

/** De kijklijst openen, over de pagina waar je bent. */
export const openKijklijst = () => show({ k: 'kijklijst' });
/** De gekozen film komt over je kijklijst heen: terug brengt je daar weer. */
function pick() {
  const id = pickRandom();
  if (id == null) { toast(t(dienstenOnbekend() || (S.onMine ? 'kijklijst.nietsOpDienstenKort' : 'kijklijst.leeg'))); return }
  const replace = !$('#sheet').hidden && stackSize() && topS().k === 'film' && topS().cur.pick === 'watch';
  openFilm(id, { pick: 'watch', replace });
}

registerActions({ pick, kijklijst: openKijklijst }, { account: 'kijklijst' });
document.addEventListener('change', e => { if (e.target.id === 'onmine') { S.onMine = e.target.checked; keepTop() } });
