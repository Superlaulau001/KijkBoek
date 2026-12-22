// Avatar: rond rondje met de eerste letter van iemands naam, in een vaste kleur per persoon.
// De kleur komt uit het id (niet uit de naam): wie zijn naam verandert, houdt dezelfde kleur.
// Alleen versiering: de naam staat er altijd naast, dus aria-hidden (anders leest VoiceOver de letter voor).
import { esc } from '../core/format.js';

/** Aantal kleuren: --avatar-1 … --avatar-16 in styles/tokens.css. */
export const AVATAR_KLEUREN = 16;

/** Vaste kleur (1 … 16) voor een id: altijd dezelfde, op elk toestel (FNV-1a-hash, geen toeval). */
export function avatarKleur(id) {
  let h = 0x811c9dc5;
  for (const c of String(id ?? '')) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0 }
  return (h % AVATAR_KLEUREN) + 1;
}

/** Eerste letter als hoofdletter; ook goed bij emoji en andere tekens van twee codes. Leeg → '?'. */
export const eersteLetter = naam => (Array.from(String(naam ?? '').trim())[0] || '?').toLocaleUpperCase();

/** De avatar zelf. naam = wat ernaast staat, id = vaste sleutel van de persoon (straks het account-id). */
export const avatar = (naam, id) =>
  `<span class="av" style="--c:var(--avatar-${avatarKleur(id ?? naam)})" aria-hidden="true">${esc(eersteLetter(naam))}</span>`;
