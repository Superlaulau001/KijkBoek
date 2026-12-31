// Over jou: je foto en je zin op het profiel, het venster 'Profiel aanpassen' en het venster waarin je je foto op zijn plek schuift. Alleen tekenen.
import { $ } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { openSheet } from '../../core/sheets.js';
import { rondeFoto } from '../../ui/avatar.js';
import { button } from '../../ui/button.js';
import { naamHier, vriendenNaam } from './logic.js';
import { mijnFoto, mijnNaam, mijnZin, NAAM_MAX, ZIN_MAX } from './mij-logic.js';
import { ligging, naarSchuif, verst } from './uitsnede.js';
import { beeldRij } from './kop.js';

const tk = (sleutel, o) => t('profiel.mij.' + sleutel, o);

/** Onder de foto van je film: je eigen foto in een rondje, met je zin eronder. Is er nog niets, dan vraagt de app erom. */
export function mijBlok() {
  const foto = mijnFoto(), zin = mijnZin();
  return `<button class="mijfoto" data-act="${foto ? 'mij' : 'mijFoto'}" aria-label="${tk(foto ? 'fotoVeranderen' : 'fotoKiezen')}">${rondeFoto(foto)}</button>
  <button class="mijzin${zin ? '' : ' leeg'}" data-act="mijZin">${zin ? esc(zin) : tk('zinLeeg')}</button>`;
}

const teller = zin => tk('teller', { n: zin.length, max: ZIN_MAX });
const naamVeld = d => `<label class="lab" for="mij-naam">${tk('naam')}</label><input class="field" id="mij-naam" type="text" maxlength="${NAAM_MAX}" autocomplete="nickname" enterkeyhint="next" placeholder="${tk('naamPlaats')}" value="${esc(d.naam ?? mijnNaam())}">`;
/** desc: {naam, zin} = wat je al typte. Je naam staat er niet als veld als je er een hebt die vrienden zien: die verander je bij je profiel voor vrienden. */
export function drawMij(d) {
  const foto = mijnFoto(), vast = vriendenNaam(), zin = d.zin ?? mijnZin(), wieZiet = naamHier() ? tk('alleenJij') : tk('alleenJijFoto') + (vast ? ' ' + tk('naamZien') : '');
  openSheet(`<h3 class="mq">${tk('titel')}</h3>
  <div class="mijtop"><button class="mijgroot" data-act="mijFoto" aria-label="${tk(foto ? 'fotoVeranderen' : 'fotoKiezen')}">${rondeFoto(foto)}</button>
  <div><button data-act="mijFoto">${tk(foto ? 'andereFoto' : 'kiesFoto')}</button>${foto ? `<button class="weg" data-act="mijFotoWeg">${tk(d.weg ? 'fotoWegZeker' : 'fotoWeg')}</button>` : ''}</div></div>
  ${vast ? `<button class="kv pbeeldrij" data-act="profielBewerken"><span>${tk('naam')}</span><b>${esc(vast)} ›</b></button>` : naamHier() ? naamVeld(d) : ''}
  <label class="lab mijlab" for="mij-zin">${tk('zin')}<span id="mij-tel" aria-hidden="true">${teller(zin)}</span></label>
  <input class="field" id="mij-zin" type="text" maxlength="${ZIN_MAX}" autocomplete="off" enterkeyhint="done" placeholder="${tk('zinPlaats')}" value="${esc(zin)}">
  <div class="mijrij">${beeldRij()}</div><p class="small">${wieZiet}</p>
  <div class="acts">${button({ label: tk('opslaan'), act: 'mijOpslaan', variant: 'pri' })}</div>`, { tall: true });
}
export const zetTeller = zin => { const el = $('#mij-tel'); if (el) el.textContent = teller(zin) };
/** De cursor in een veld, achteraan. preventScroll: het venster staat dan nog onder het scherm, en WebKit schoof er de hele app voor omhoog. */
export function focusVeld(naam) {
  const el = $('#mij-' + naam); if (!el) return;
  el.focus({ preventScroll: true }); el.setSelectionRange(el.value.length, el.value.length);
}

const stijl = d => ligging(d.stand, d.foto);
/** desc: {foto (core/beeld.openBeeld), stand (uitsnede.js), bezig} */
export function drawMijFoto(d) {
  openSheet(`<h3 class="mq">${tk('verplaats')}</h3><div class="sub">${tk('verplaatsUitleg')}</div>
  <div class="mijsnij" tabindex="0" role="group" aria-label="${tk('kader')}"><div class="mijrond"><img src="${d.foto.url}" alt="" draggable="false" style="${Object.entries(stijl(d)).map(([k, v]) => `${k}:${v}`).join(';')}"></div></div>
  ${verst(d.foto) > 1 ? `<label class="mijschuif"><span>${tk('grootte')}</span><input type="range" id="mij-grootte" min="0" max="1" step="0.005" value="${naarSchuif(d.stand.z, d.foto).toFixed(3)}"></label>` : ''}
  <div class="acts">${button({ label: tk(d.bezig ? 'bezig' : 'gebruik'), act: 'mijGoed', variant: 'pri', attrs: d.bezig ? { disabled: 'disabled' } : undefined })}</div>`, { tall: true });
}
/** Alleen de foto verzetten: dit gebeurt bij elke beweging van je vinger. schuif = ook de schuif eronder. */
export function zetStand(d, schuif = true) {
  const img = $('#panel .mijrond img'); if (img) Object.assign(img.style, stijl(d));
  const s = schuif && $('#mij-grootte'); if (s) s.value = naarSchuif(d.stand.z, d.foto);
}
