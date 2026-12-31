// Avatar: rond rondje met de eerste letter van iemands naam, in een vaste kleur per persoon.
// De kleur komt uit het id (niet uit de naam): wie zijn naam verandert, houdt dezelfde kleur.
// Alleen versiering: de naam staat er altijd naast, dus aria-hidden (anders leest VoiceOver de letter voor).
import { esc } from '../core/format.js';

/** Aantal kleuren: --avatar-1 … --avatar-16 in styles/tokens.css. */
export const AVATAR_KLEUREN = 16;

/** Vast getal bij een tekst: altijd hetzelfde, op elk toestel (FNV-1a-hash, geen toeval). */
export function hashVan(tekst) {
  let h = 0x811c9dc5;
  for (const c of String(tekst ?? '')) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0 }
  return h;
}
/** Vaste kleur (1 … 16) voor een id. */
export const avatarKleur = id => (hashVan(id) % AVATAR_KLEUREN) + 1;
/** De kleur van een persoon als CSS-waarde: geel voor jou, anders zijn vaste kleur. Fillem zelf (p.fillem) is geen persoon: gewoon de kleur van tekst. */
export const persoonKleur = p => (p.jij ? 'var(--kleur-jij)' : p.fillem ? 'var(--kleur-tekst)' : `var(--avatar-${avatarKleur(p.id)})`);

/** Eerste letter als hoofdletter; ook goed bij emoji en andere tekens van twee codes. Leeg → '?'. */
export const eersteLetter = naam => (Array.from(String(naam ?? '').trim())[0] || '?').toLocaleUpperCase();

/** De avatar zelf. naam = wat ernaast staat, id = vaste sleutel van de persoon (straks het account-id).
 *  maat = 28, 32, 38, 40, 42, 44, 46, 54, 58, 60 of 66 (klassen in ui.css); jij = het gele rondje van de gebruiker zelf. */
export const avatar = (naam, id, { maat = 40, jij = false } = {}) =>
  `<span class="av${maat === 40 ? '' : ' m' + maat}${jij ? ' jij' : ''}"${jij ? '' : ` style="--c:var(--avatar-${avatarKleur(id ?? naam)})"`} aria-hidden="true">${esc(eersteLetter(naam))}</span>`;

/** Je profielfoto in een rondje. foto = een plaatje als data-URL; zonder foto een grijs poppetje. De maat is --rondfoto (ui.css). decoding="sync": dan is er
 *  geen leeg rondje te zien als het scherm opnieuw getekend wordt. */
export const rondeFoto = foto => `<span class="rondfoto">${foto ? `<img src="${foto}" alt="" decoding="sync">`
  : '<svg viewBox="0 0 75 75" aria-hidden="true"><path d="M37.5 10.8c7.7 0 12.9 5.3 12.9 12.8 0 9.5-5.5 19.6-12.9 19.6s-12.9-10.1-12.9-19.6c0-7.5 5.2-12.8 12.9-12.8z"/><path d="M31 47.8q.8-.1 1.3.4l5.2 5.1 5.2-5.1q.5-.5 1.3-.4C55 49 65 52.8 65 60v16H10V60c0-7.2 10-11 21-12.2z"/></svg>'}</span>`;

/** Het gezicht van een persoon: zijn letter, of bij Fillem zelf het icoon van de app. maat = 28, 44 of 54 bij Fillem, anders zie avatar(). */
export const gezicht = (p, maat) => (p.fillem ? `<span class="av m${maat} fillem" aria-hidden="true"><img src="/icons/icon-192.png" alt=""></span>` : avatar(p.naam, p.id, { maat, jij: p.jij }));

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
