// Kleurbanen: onder de maker van de week krijgt elke andere maker een baan in een eigen kleur, met portret, naam en film. Een tik klapt
// hem open (banen.js): wat de maker zegt, wie er meededen en waar de maker zelf ook aan meewerkte. Staat er zolang de filmhuizen uit zijn
// (flags.filmhuizen); staan die aan, dan komt hier de filmstraat (straat-screen.js).
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { bezit, telwoord, naamBreed } from './agenda.js';
import { knoppen, filmBeeld } from './delen.js';
import { plaats } from './banen.js';
import { crewDeel, ookDeel } from './crew.js';

/** Zoveel kleuren zijn er (--baan-1 en verder in tokens.css); daarna begint het opnieuw. */
export const BANEN = 13;
/** Hoe breed de naam minstens moet passen, in em: daar rekent de opmaak de lettergrootte mee uit. 'van Eck' blijft bij elkaar, een langere
 *  achternaam als 'van der Meulen' mag over twee regels, en een dubbele naam na het streepje. Een woord breekt nooit af. */
const breedte = m => { const regels = [m.voornaam, m.achternaam], breedst = delen => Math.max(...delen.map(naamBreed)); return +Math.max(breedst(regels.join(' ').match(/[^\s-]*-|[^\s-]+/g) || ['']), Math.min(breedst(regels), 5)).toFixed(2) };

const baan = (m, i, alle) => { const k = i % BANEN + 1, vraag = m.crew ? t('ontdek.wieMee') : t('ontdek.meerOver', { naam: esc(m.voornaam) });
  return `<li class="${plaats(i, alle.length)}" style="--bk:var(--baan-${k});--bt:var(--baan-tekst-${k});--bb:var(--baan-balk-${k})"><article class="baan">
  <div class="baanin"><div><div class="baanik ${m.portret ? 'baanlos' : 'baanvol'}"><img src="${m.portret || m.foto}" alt="${esc(t('ontdek.portret', { naam: m.naam }))}" loading="lazy"></div>
  <div class="baantekst"><h3 style="--m:${breedte(m)}">${esc(m.voornaam)} <br>${esc(m.achternaam)}</h3>
  <div class="baanfilm">${filmBeeld(m.film)}<b>${esc(m.film.titel)}</b>${m.film.zin ? `<p>${esc(m.film.zin)}</p>` : ''}</div></div></div></div>
  <button class="baanknop" data-baan="${esc(m.id)}" aria-expanded="false" aria-controls="baan-${esc(m.id)}" aria-label="${vraag} ${esc(m.film.titel)}"><span class="dicht">${vraag}</span><span class="open">${t('ontdek.inklappen')}</span>${svg('chev', 2.6)}</button></article>
  <div class="baanmeer${m.crew ? '' : ' kort'}" id="baan-${esc(m.id)}" hidden><div class="baanzegt">${m.zegt ? `<p class="citaat">${esc(m.zegt)}</p>` : ''}
  ${knoppen(m.film, t('ontdek.site', { wie: bezit(m.voornaam) }), m.link || m.film.link)}</div>${crewDeel(m)}${ookDeel(m)}</div></li>` };

/** De maker van de week staat al op de foto, dus die niet nog eens. */
export function meerMakers({ makers, week }) {
  const lijst = makers.filter(m => m.id !== week.maker.id), n = lijst.length;
  return !n ? '' : `<section class="mkbanen"><h2 class="mkgroot">${t('ontdek.nogMakers', { n, telwoord: telwoord(n) })}</h2><ul>${lijst.map(baan).join('')}</ul></section>`;
}
