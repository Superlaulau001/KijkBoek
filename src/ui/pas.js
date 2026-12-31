// Je filmpas (docs/stijl.md): een kaart met gaatjes langs de rand, in de kleur die je koos, met je naam en je gebruikersnaam. Staat hij open, dan staan ook je code en
// je vier favoriete films erop. Hij vult zich terwijl je een account maakt, en krijgt daarna een plek achter je naam in Instellingen. Alleen tekenen: wat erop staat
// weten features/account en features/filmpas. Opmaak: pas.css; het openklappen: beweeg/pas.js.
import { APP_NAME } from '../app.config.js';
import { esc, fmtDate } from '../core/format.js';
import { t } from '../core/i18n/index.js';
import { avatar, eersteLetter, rondeFoto } from './avatar.js';
import { breedte } from './breedte.js';
import { svg } from './icon.js';
import { an, mag } from './beweeg/basis.js';
import { DUUR, rekStappen } from './beweeg/stappen.js';
import { onthoudTeken, verschijn } from './beweeg/teken.js';

/** --pas-1 … --pas-7 in styles/tokens.css, in de volgorde waarin je ze kiest. */
export const PAS_KLEUREN = 7;
/** Een kleur die niet bestaat (van een nieuwere app, of stuk) wordt de eerste. */
export const pasKleur = n => (Number.isInteger(n) && n >= 1 && n <= PAS_KLEUREN ? n : 1);
const vlak = kleur => `var(--pas-${pasKleur(kleur)})`;

const MERK = APP_NAME.replace('ll', '<i>l</i><i>l</i>');
const ziet = open => t(open ? 'ui.pas.iedereen' : 'ui.pas.vrienden');
const niemand = () => `<span class="av m66 leeg" aria-hidden="true">${svg('profiel', 1.7)}</span>`;
/** --b: ongeveer zo breed is je naam, met wat speling. pas.css kiest er de maat bij: een lange naam krijgt kleinere letters, en is dat niet genoeg, dan twee regels. */
const ruim = tekst => (breedte(tekst) * 1.08).toFixed(1);
const regel = (klasse, tekst, leeg, stijl = '') => `<span class="${klasse}${tekst ? '' : ' leeg'}"${stijl}>${esc(tekst || leeg)}</span>`;
const naamRegel = naam => regel('pasnaam', naam, t('ui.pas.leegNaam'), ` style="--b:${ruim(naam || t('ui.pas.leegNaam'))}"`);
const alsNaam = naam => (naam || '').trim(), alsGebruiker = naam => (naam ? '@' + naam : ''), leegGebruiker = () => '@' + t('ui.pas.leegGebruikersnaam');

/** Eén van de vier plekken op een open pas. beeld = het affiche (html), of niets: dan een plus. attr = kant-en-klare attributen van de knop; zonder is het alleen beeld. */
export const pasFilm = ({ beeld = '', naam = '', attr = '' } = {}) => (attr ? `<button type="button" class="pasfilm" ${attr} aria-label="${esc(naam)}">${beeld || svg('plus', 2.1)}</button>`
  : `<span class="pasfilm"${naam ? ` role="img" aria-label="${esc(naam)}"` : ' aria-hidden="true"'}>${beeld}</span>`);

/**
 * kleur = 1 tot en met 7; open = iedereen ziet je films, anders alleen je vrienden (null: dat weten we nu niet); sinds = 'JJJJ-MM-DD'; code = zoals je hem toont; foto = data-URL.
 * films = vier keer pasFilm(): dan staat de pas open. alleenBeeld = hij herhaalt wat er al in de velden staat, dus VoiceOver slaat hem over.
 */
export const pas = ({ naam = '', gebruikersnaam = '', kleur = 1, open = true, sinds = '', code = '', foto = '', films, alleenBeeld = false }) => `<div class="pas${films ? ' vol' : ''}" style="--pas:${vlak(kleur)}" ${alleenBeeld ? 'aria-hidden="true"' : `role="group" aria-label="${t('ui.pas.naam')}"`}>
  <i class="pasgat" aria-hidden="true"></i><div class="paskop"><span class="pasmerk" role="img" aria-label="${APP_NAME}">${MERK}</span>${open == null ? '' : `<span class="pasoog" role="img" aria-label="${ziet(open)}">${svg(open ? 'oog' : 'slot')}</span>`}</div>
  <div class="paswie">${foto ? rondeFoto(foto) : alsNaam(naam) ? avatar(alsNaam(naam), '', { maat: 66, jij: true }) : niemand()}<div>${naamRegel(alsNaam(naam))}${regel('pasgnaam', alsGebruiker(gebruikersnaam), leegGebruiker())}</div></div>
  ${films ? `<div class="pasfilms">${films.join('')}</div>` : ''}<div class="pasvoet"><span>${sinds ? t('ui.pas.sinds', { d: fmtDate(sinds) }) : ''}</span>${code ? `<span class="pascode"><span class="vo">${t('ui.pas.code')} </span>${esc(code)}</span>` : ''}</div><i class="pasgat onder" aria-hidden="true"></i></div>`;

function zetRegel(el, tekst, leeg) { el.textContent = tekst || leeg; el.classList.toggle('leeg', !tekst) }
/** Je letter, of een poppetje zolang je nog geen naam hebt. */
function zetLetter(av, naam) {
  const letter = naam ? eersteLetter(naam) : '', was = av.classList.contains('leeg') ? '' : av.textContent; if (letter === was) return;
  av.classList.toggle('leeg', !letter); av.classList.toggle('jij', !!letter); av.innerHTML = letter ? `<span>${esc(letter)}</span>` : svg('profiel', 1.7);
  if (!letter !== !was) verschijn(av.firstElementChild);   // een andere letter staat er gewoon: je typt nog
}
/** De pas bijwerken terwijl je typt of kiest, zonder hem opnieuw te tekenen. Wat je niet meegeeft, blijft zoals het is. */
export function zetPas(el, { naam, gebruikersnaam, kleur, open }) {
  const stuk = s => el.querySelector(s);
  if (naam !== undefined) { const el = stuk('.pasnaam'), av = stuk('.av'); zetRegel(el, alsNaam(naam), t('ui.pas.leegNaam')); el.style.setProperty('--b', ruim(el.textContent)); if (av) zetLetter(av, alsNaam(naam)) }
  if (gebruikersnaam !== undefined) zetRegel(stuk('.pasgnaam'), alsGebruiker(gebruikersnaam), leegGebruiker());
  if (kleur !== undefined) el.style.setProperty('--pas', vlak(kleur));
  if (open !== undefined) { const oog = stuk('.pasoog'), erna = onthoudTeken(oog); oog.innerHTML = svg(open ? 'oog' : 'slot'); oog.setAttribute('aria-label', ziet(open)); erna(oog) }
}

/** De zeven kleuren naast elkaar, met een ring om de gekozen. Tikken komt binnen als data-paskleur: roep dan kiesKleur(knop) aan. */
export const kleurKeuze = gekozen => `<div class="paskleuren" role="group" aria-label="${t('ui.pas.kleurVan')}"><i class="pasring" style="--n:${pasKleur(gekozen) - 1}" aria-hidden="true"></i>${Array.from({ length: PAS_KLEUREN }, (_, i) =>
  `<button type="button" data-paskleur="${i + 1}" aria-label="${t('ui.pas.kleur.' + (i + 1))}" aria-pressed="${i + 1 === pasKleur(gekozen)}"><i style="background:${vlak(i + 1)}"></i></button>`).join('')}</div>`;
/** De ring gaat naar deze knop. → het nummer van de kleur */
export function kiesKleur(knop) {
  const rij = knop.parentElement, ring = rij.querySelector('.pasring'), was = ring.offsetLeft, n = +knop.dataset.paskleur;
  for (const b of rij.querySelectorAll('button')) b.setAttribute('aria-pressed', b === knop); ring.style.setProperty('--n', n - 1);
  const ver = was - ring.offsetLeft; if (ver && mag()) an(ring, rekStappen({ ver, b: ring.offsetWidth }), DUUR.vak); return n;
}
