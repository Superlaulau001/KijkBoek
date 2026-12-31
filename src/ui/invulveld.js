// Een invulveld: de naam erboven, en rechts een rondje dat een vinkje wordt zodra het klopt (docs/stijl.md). Alleen tekenen en bewegen: of iets klopt weet het
// onderdeel zelf. Het rondje is alleen beeld; wat er mis is staat altijd in tekst. En een half venster met zulke velden. Opmaak: invulveld.css.
import { esc } from '../core/format.js';
import { attrs as alsAttrs } from './button.js';
import { doeKnop } from './doeknop.js';
import { afRing, openRing, ringHtml } from './beweeg/ring.js';
import { tekenWoorden } from './beweeg/woord.js';

/**
 * naam = wat erboven staat; leeg = wat er staat zolang je niets typte; voor = een teken ervoor ('@'); goed = het klopt al; ring = met zo'n rondje; knop = html van een
 * knop rechts in het veld (tussen de tekst en het rondje); attrs = {autocomplete: 'email', …}. Alles gewone tekst: hier wordt het ge-escaped.
 */
export const invulVeld = ({ id, naam, type = 'text', waarde = '', leeg = '', voor = '', goed = false, ring = true, knop = '', attrs = {} }) => `<div class="iveld"><label for="${id}">${esc(naam)}</label>
  <div class="ivak${knop ? ' metknop' : ''}">${voor ? `<span class="ivvoor" aria-hidden="true">${esc(voor)}</span>` : ''}<input id="${id}" type="${type}" value="${esc(waarde)}" placeholder="${esc(leeg)}"${alsAttrs(attrs)}>${knop}${ring ? ringHtml({ maat: 24, af: goed }) : ''}</div></div>`;

/** Klopt dit veld (nog)? Dan wordt het rondje een vinkje, of het gaat weer open. */
export function zetGoed(input, goed) {
  const ring = input?.closest('.ivak')?.querySelector('.bw-ring'); if (!ring || ring.classList.contains('af') === !!goed) return;
  if (goed) afRing(ring, { kort: true }); else openRing(ring);
}

/** Het veld hierna in hetzelfde formulier, of niets: daar gaat 'Volgende' op het toetsenbord heen. */
export function volgendVeld(input) { const velden = [...input.form.querySelectorAll('input:not([hidden])')]; return velden[velden.indexOf(input) + 1] }

/** Tekst die al tijdens het typen wordt opgeschoond (een gebruikersnaam). De cursor blijft waar je typt. → wat er nu staat */
export function typSchoon(input, schoon) {
  const w = input.value, nu = schoon(w), na = schoon(w.slice(0, input.selectionStart ?? w.length)).length;
  if (w !== nu) { input.value = nu; input.setSelectionRange(na, na) } return nu;
}

/** Wat er nog mist komt in de plaats van de naam boven het veld ('Nog 3 tekens'). Leeg = weer gewoon de naam. fout = je wilde al verder, dus nu valt het op. VoiceOver
 *  noemt altijd ook de naam zelf. */
export function zetVeldNaam(input, naam, mist = '', fout = false) {
  const label = input?.closest('.iveld')?.querySelector('label'), tekst = mist || naam; if (!label) return;
  if (mist) input.setAttribute('aria-label', `${naam}. ${mist}`); else input.removeAttribute('aria-label');
  if (fout) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
  if (label.textContent !== tekst || label.classList.contains('mis') !== fout) tekenWoorden(() => [label], () => { label.textContent = tekst; label.classList.toggle('mis', fout) });
}

/** Een half venster waarin je iets invult. velden en links (onder de knop) = html. De knop vertelt zelf hoe ver hij is; versturen kan ook met 'Ga' op het toetsenbord: allebei een submit. */
export const invulVenster = ({ id, titel, uitleg, velden, fout = '', knop, links = '' }) => `<form class="invul" id="${id}" novalidate><h3 class="mq">${esc(titel)}</h3>
  <p class="ivuitleg">${esc(uitleg)}</p>${velden}<p class="ivfout" role="alert"${fout ? '' : ' hidden'}>${esc(fout)}</p>${doeKnop(knop)}${links}</form>`;
/** Wat er mis is, onder de velden. Leeg = het klopt weer. */
export function zetInvulFout(form, tekst) { const el = form?.querySelector('.ivfout'); if (el) { el.textContent = tekst || ''; el.hidden = !tekst } }
