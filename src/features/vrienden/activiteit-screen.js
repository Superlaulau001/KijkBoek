// Activiteit van vrienden (fase 2, blok S5): het blok 'Wat je vrienden kijken' onder je vrienden in de Vrienden-tab.
// Zelfde opbouw als de demo (.act): avatar, zin, eventueel cijfer en openbare review, wanneer, en rechts de poster.
// Vormgeving bewust eenvoudig: de echte komt in de ontwerpfase. Alleen tekenen; 'Meer' staat in index.js.
import { esc } from '../../core/format.js';
import { $, zetHtml } from '../../core/dom.js';
import { t, fmtRelative } from '../../core/i18n/index.js';
import { avatar } from '../../ui/avatar.js';
import { affiche } from '../../ui/strook.js';
import { samenBlok } from './samen-screen.js';
import { button } from '../../ui/button.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { meldKnop } from '../melden/screen.js';
import { poster, phHtml } from '../film/parts.js';
import { activiteitStand, laadActiviteit, titelVan } from './activiteit-logic.js';

const tk = (k, v) => t('vrienden.echt.act.' + k, v);

/** Rechts: de poster (tik = de film). Een eigen film van een ander kun je niet openen: alleen de plaatshouder. */
function filmRechts(a, titel) {
  const r = a.soort === 'kijkbeurt' ? a.r : null;   // het cijfer van je vriend: een witte strook
  if (a.custom || !a.filmId) return `<span class="vr-act-po">${affiche(phHtml(titel, true), r, true)}</span>`;
  return `<button data-open="${a.filmId}">${affiche(poster(a.filmId, 'w154', titel) || phHtml(titel, true), r, true)}<span class="vo">${esc(titel)}</span></button>`;
}

/** Eén regel activiteit. */
export function itemHtml(a) {
  const titel = (a.custom ? maskeer(titelVan(a)) : titelVan(a)) || t('ui.onbekendeFilm');   // eigen film: titel zelf getypt
  const zin = a.soort === 'lijst'
    ? tk('lijst', { naam: `<b>${esc(maskeer(a.lijstNaam))}</b>` }) + ` <span class="vr-act-extra">${tk('films', { n: a.lijstAantal })}</span>`
    : tk(a.soort, { t: `<b>${esc(titel)}</b>` });
  return `<div class="act vr-act"><button class="vr-act-wie" data-vriend="${esc(a.gebruikersnaam)}" aria-label="${esc(a.weergavenaam)}">${avatar(a.weergavenaam, a.gebruikersnaam)}</button>
    <div class="tx"><b>${esc(a.weergavenaam)}</b> ${zin}${a.rev ? `<q>${esc(maskeer(a.rev))}</q>` : ''}<small>${fmtRelative(a.moment)}</small>${a.rev ? meldKnop({ soort: 'review', doel: a.id, wie: a.gebruikersnaam }) : ''}${a.soort === 'lijst' ? meldKnop({ soort: 'lijst', doel: a.id, wie: a.gebruikersnaam }) : ''}</div>
    ${a.soort === 'lijst' ? '' : filmRechts(a, titel)}</div>`;
}

/** Alleen het blok #vr-act opnieuw tekenen (de rest van de tab, en het toetsenbord bij het zoekveld, blijft staan). */
export function zetActiviteit() { const el = $('#vr-act'); if (el) zetHtml(el, activiteitHtml()) }

/** De inhoud van het blok onder je vrienden (alleen als je vrienden hebt). */
export function activiteitHtml() {
  laadActiviteit(zetActiviteit);
  const s = activiteitStand(), kop = `<h2 class="sec">${tk('kop')}</h2>`;
  if (s.stand === 'laden') return `${kop}<p class="small" role="status">${tk('laden')}</p>`;
  if (s.stand === 'fout') return `${kop}<p class="small">${t('vrienden.echt.fout.' + s.fout)}</p>`;
  if (!s.items.length) return `${kop}<p class="small">${tk('leeg')}</p>`;
  const titel = id => titelVan({ filmId: id }) || t('ui.onbekendeFilm');
  const samen = samenBlok(s.items.filter(a => a.soort === 'kijkbeurt' && !a.custom).map(a => ({ filmId: a.filmId, naam: a.weergavenaam, r: a.r })), titel);
  // wat al in het grote affiche staat, komt niet nog eens in de lijst (behalve met een review)
  const rest = s.items.filter(a => !(a.soort === 'kijkbeurt' && a.filmId === samen.id && !a.rev));
  return `${samen.html}${kop}${rest.map(itemHtml).join('')}
    ${s.fout ? `<p class="small">${t('vrienden.echt.fout.' + s.fout)}</p>` : ''}
    ${s.meer ? `<div class="acts">${button({ label: tk(s.laadtMeer ? 'laden' : 'meer'), act: 'vrActMeer', attrs: s.laadtMeer ? { disabled: 'disabled' } : {} })}</div>` : ''}`;
}
