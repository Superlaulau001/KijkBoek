// Mijn profiel: het blok 'Profiel' in Instellingen en de sheets 'profielMaken' en 'profielBewerken'.
// Alleen tekenen; wat de knoppen doen staat in index.js.
import { CONTACT } from '../../app.config.js';
import { flags } from '../../flags.js';
import { openScherm } from '../../ui/scherm.js';
import { sectieKop } from '../../ui/balk.js';
import { $ } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { keepTop, topS } from '../../core/sheets.js';
import { button } from '../../ui/button.js';
import { doeKnop } from '../../ui/doeknop.js';
import { hertekenInstellingen } from '../instellingen/open.js';
import { aan, profielStand, laadAlsNodig, ververs, mijnCode, huidigProfiel, beginVan, getypt, NAAM_MAX, WEERGAVE_MAX, BIO_MAX } from './logic.js';

const kv = (label, waarde) => `<div class="kv"><span>${label}</span><b>${waarde}</b></div>`;

/** Waarom het niet lukte. deels: de rest is wel bewaard. */
export const foutTekst = ({ fout, deels }) => t('mijnprofiel.fout.' + fout, { mail: CONTACT }) + (deels ? ' ' + t('mijnprofiel.restBewaard') : '');

/** Wat er staat zolang je profiel er niet is (s = profielStand()): het laadt, het lukte niet, of je hebt er geen. herteken() als het antwoord er is. klasse = van de tekst */
export function zonderProfiel(s, herteken, klasse = 'small') {
  if (s.stand === 'laden') { laadAlsNodig(herteken); return `<p class="${klasse}" role="status">${t('mijnprofiel.laden')}</p>` }
  const [tekst, label, act, variant] = s.stand === 'fout' ? [foutTekst(s), 'opnieuw', 'profielOpnieuw', ''] : [t('mijnprofiel.geenUitleg'), 'maken', 'profielMaken', 'pri'];
  return `<p class="${klasse}">${tekst}</p><div class="acts">${button({ label: t('mijnprofiel.' + label), act, variant })}</div>`;
}

/** Het blok 'Profiel' in Instellingen (slot 'acties'). */
export function profielBlok(desc) {
  if (!flags.vrienden || !aan()) return '';
  const s = profielStand(); ververs();
  const kop = sectieKop(t('mijnprofiel.kop')); if (s.stand !== 'ok') return kop + zonderProfiel(s, hertekenInstellingen);
  const p = s.profiel, open = !!p.openbaar;
  return `${kop}
  ${kv(t('mijnprofiel.gebruikersnaam'), '@' + esc(p.gebruikersnaam))}
  ${kv(t('mijnprofiel.weergavenaam'), esc(p.weergavenaam))}
  <label class="lab">${t('mijnprofiel.wieZiet')}</label>
  <div class="seg keuzerij" style="margin-top:0">
    <button class="${open ? 'on' : ''}" data-openbaar="1" aria-pressed="${open}"><span class="ktekst">${t('mijnprofiel.openbaar')}</span></button>
    <button class="${open ? '' : 'on'}" data-openbaar="0" aria-pressed="${!open}"><span class="ktekst">${t('mijnprofiel.prive')}</span></button>
  </div>
  <p class="small">${t(open ? 'mijnprofiel.openbaarUitleg' : 'mijnprofiel.priveUitleg')}</p>
  ${kv(t('mijnprofiel.code'), esc(mijnCode()))}
  <p class="small">${t('mijnprofiel.codeUitleg')}</p>
  ${desc && desc.codeBevestig ? `<p class="small poort-let">${t('mijnprofiel.nieuweCodeUitleg')}</p>` : ''}
  <div class="acts">${button({ label: t('mijnprofiel.codeDelen'), act: 'profielDeel' })}${button({ label: t(desc && desc.codeBevestig ? 'mijnprofiel.nieuweCodeBevestig' : 'mijnprofiel.nieuweCode'), act: 'profielCode' })}</div>
  <div class="acts">${button({ label: t('mijnprofiel.bewerken'), act: 'profielBewerken' })}</div>`;
}

const veld = (naam, waarde, extra) =>
  `<label class="lab" for="pf-${naam}">${t('mijnprofiel.' + naam)}</label><input class="field" id="pf-${naam}" name="${naam}" value="${esc(waarde ?? '')}" ${extra}>`;

/** 'Over jou' staat op je profiel voor vrienden. Zolang dat er niet is, leest niemand het. */
const metBio = () => flags.vrienden;
/** Formulier voor maken en bewerken. bewerken: met bio en de uitleg over 30 dagen. */
function formulier(desc, { titel, sub, p, bewerken }) {
  const naam = desc.naam ?? p?.gebruikersnaam ?? '', weergave = desc.weergave ?? p?.weergavenaam ?? '', bio = desc.bio ?? p?.bio ?? '';
  openScherm({ titel: t(titel) }, `${sub ? `<p class="small">${t(sub)}</p>` : ''}
  ${veld('gebruikersnaam', naam, `autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="${NAAM_MAX + 1}" aria-describedby="pf-naamstatus"`)}
  <p class="small" id="pf-naamstatus" role="status">${desc.naamStatus ? t('mijnprofiel.status.' + desc.naamStatus) : t('mijnprofiel.naamRegels')}</p>
  ${bewerken ? `<p class="small">${t('mijnprofiel.naamWijzigUitleg')}</p>` : ''}
  ${veld('weergavenaam', weergave, `autocomplete="nickname" maxlength="${WEERGAVE_MAX}"`)}
  ${bewerken ? '' : `<p class="small">${t('mijnprofiel.openbaarUitleg')} ${t('mijnprofiel.makenKan')}</p>`}
  ${bewerken && metBio() ? `<label class="lab" for="pf-bio">${t('mijnprofiel.bio')}</label><textarea class="field" id="pf-bio" name="bio" rows="3" maxlength="${BIO_MAX}" placeholder="${esc(t('mijnprofiel.bioPlaats'))}">${esc(bio)}</textarea>` : ''}
  <p class="poort-fout" id="pf-fout" role="alert"${desc.fout ? '' : ' hidden'}>${desc.fout ? foutTekst(desc) : ''}</p>
  <div class="acts">${doeKnop({ tekst: t('mijnprofiel.' + (desc.bezig ? (bewerken ? 'opslaanBezig' : 'makenBezig') : bewerken ? 'opslaan' : 'maken')), stand: desc.bezig ? 'bezig' : 'rust', act: 'profielOpslaan' })}</div>`, { smal: true });
}

export const drawProfielMaken = desc => formulier(desc, { titel: 'mijnprofiel.makenTitel', sub: 'mijnprofiel.makenSub' });
/** desc.begin is er zodra het formulier er staat. Is je profiel nog niet opgehaald (zonder internet), dan staat er waarom, en geen lege vakken. */
export function drawProfielBewerken(desc) {
  const titel = 'mijnprofiel.bewerkenTitel', s = profielStand();
  if (!desc.begin && s.stand !== 'ok') return openScherm({ titel: t(titel) }, zonderProfiel(s, () => { if (topS() === desc && !desc.begin) keepTop() }), { smal: true });
  ververs(); desc.begin = beginVan(huidigProfiel(), desc);
  formulier(desc, { titel, p: desc.begin, bewerken: true });
}
/** Je profiel is anders dan toen dit venster openging: de velden waar je nog niet aan kwam veranderen mee. Niet opnieuw tekenen, want dan springt je cursor. */
export function volgProfiel(desc) {
  desc.begin = beginVan(huidigProfiel(), desc);
  for (const [veld, waarde] of Object.entries(desc.begin)) { const el = $('#pf-' + veld); if (el && !getypt(desc, veld) && el.value !== waarde) el.value = waarde }
}

/** Wat er nu in het formulier staat. Zonder veld voor je bio: bio undefined, dus daar verandert niets aan. */
export const formulierWaarden = () => ({
  gebruikersnaam: $('#pf-gebruikersnaam')?.value ?? '', weergavenaam: $('#pf-weergavenaam')?.value ?? '', bio: $('#pf-bio')?.value ?? (metBio() ? '' : undefined)
});

/** De rode melding onderaan weg, zonder opnieuw te tekenen. */
export function zetFoutWeg() { const el = $('#pf-fout'); if (el) { el.hidden = true; el.textContent = '' } }

/** Alleen de regel onder de gebruikersnaam bijwerken (niet het hele sheet: dan blijft het toetsenbord staan). */
export function zetNaamStatus(status) {
  const el = $('#pf-naamstatus'); if (el) el.textContent = status ? t('mijnprofiel.status.' + status) : t('mijnprofiel.naamRegels');
}
