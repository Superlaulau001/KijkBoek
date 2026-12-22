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

/** De avatar zelf. naam = wat ernaast staat, id = vaste sleutel van de persoon (straks het account-id).
 *  maat = 28, 32, 38, 40, 42, 44, 46, 54 of 58 (klassen in ui.css); jij = het gele rondje van de gebruiker zelf. */
export const avatar = (naam, id, { maat = 40, jij = false } = {}) =>
  `<span class="av${maat === 40 ? '' : ' m' + maat}${jij ? ' jij' : ''}"${jij ? '' : ` style="--c:var(--avatar-${avatarKleur(id ?? naam)})"`} aria-hidden="true">${esc(eersteLetter(naam))}</span>`;

/** Teken van een groep: hooguit vier vakjes, met jou altijd als laatste. leden = [{id, naam, jij}], ook als jij er niet in staat.
 *  Zijn er te weinig mensen voor vier vakjes, dan zijn de eerste vakjes dubbel breed. */
export function groepsTeken(leden, maat = 44) {
  const anderen = leden.filter(p => !p.jij).slice(0, 3), ik = leden.find(p => p.jij), vakken = ik ? [...anderen, ik] : leden.slice(0, 4);
  const breed = 4 - vakken.length;
  return `<span class="gteken${maat === 44 ? '' : ' m' + maat}" aria-hidden="true">${vakken.map((p, i) => {
    const k = [i < breed && 'breed', p.jij && 'jij'].filter(Boolean).join(' ');
    return `<i${k ? ` class="${k}"` : ''}${p.jij ? '' : ` style="--c:var(--avatar-${avatarKleur(p.id ?? p.naam)})"`}>${esc(eersteLetter(p.naam))}</i>`;
  }).join('')}</span>`;
}
