// Vrienden, deel Activiteiten: wat je vrienden zagen, willen zien en verzamelden, met grote beelden onder elkaar.
import { esc } from '../../core/format.js';
import { docOf } from '../../core/films.js';
import { isGroot } from '../../core/groot.js';
import { t, fmtMoment } from '../../core/i18n/index.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { avatar } from '../../ui/avatar.js';
import { button } from '../../ui/button.js';
import { svg } from '../../ui/icon.js';
import { cijferTekst } from '../../ui/stars.js';
import { bigPoster, breedBeeld } from '../film/parts.js';
import { bron } from './bron.js';
import { leegHtml, standHtml, laadFout } from './stand.js';
import { toevoegActie } from '../zoeken/waar.js';

const tk = (k, v) => t('vrienden.doen.' + k, v);

/** Kop: wie, wat en wanneer, met rechts het cijfer. Eén knop naar Samen. */
const kop = a => `<button class="vakop" data-vriend="${esc(a.wie.id)}">${avatar(a.wie.naam, a.wie.id)}<span class="vawie"><b>${esc(a.wie.naam)}</b><span>${tk(a.soort, { w: fmtMoment(a.gezienOp ?? a.moment) })}</span></span>${cijferTekst(a.r, { groot: true })}</button>`;
const schrijf = a => (!bron().kan().chat ? '' : `<button data-schrijf="${esc(a.wie.id)}" aria-label="${esc(tk('schrijf', { naam: a.wie.naam }))}">${svg('quote', 2)}</button>`);

/** Rechts onder het beeld: jouw cijfer als je hem zag, anders een plus of vinkje voor je kijklijst. */
function mijn(a, titel) {
  const d = docOf(a.filmId);
  if (d && d.logs.length) return { voor: `<span class="vajij"><span>${tk('jij')}</span>${cijferTekst(d.rating, { jij: true })}</span>`, na: '' };
  if (a.custom) return { voor: '', na: '' };
  const aan = !!(d && d.watch);
  return { voor: '', na: `<button class="${aan ? 'on' : ''}" data-wadd="${a.filmId}" aria-label="${esc(titel)}: ${t(aan ? 'ui.opKijklijst' : 'ui.zetOpKijklijst')}">${svg(aan ? 'check' : 'plus', 2.4)}</button>` };
}

function lijstHtml(a) {
  const L = a.lijst, naam = esc(maskeer(L.naam));
  return `<button class="vastrook" data-vlijst="${esc(L.id)}" data-van="${esc(a.wie.id)}" aria-label="${naam}">${L.films.slice(0, 4).map(id => bigPoster(id, '', 'w342')).join('')}</button>
    <div class="vaonder"><button class="vatekst" data-vlijst="${esc(L.id)}" data-van="${esc(a.wie.id)}"><b>${naam}</b><small>${tk('lijstMet', { n: L.aantal })}</small></button><span class="vaknop">${schrijf(a)}</span></div>`;
}
/** zelfde = net als het item erboven over deze film: dan een smalle rij met poster in plaats van het grote beeld. Op een groot scherm staan ze
 *  naast elkaar in plaats van onder elkaar, dus daar heeft elk item zijn eigen beeld. */
function filmHtml(a, zelfde) {
  const titel = (a.custom ? maskeer(a.titel) : a.titel) || t('ui.onbekendeFilm'), m = mijn(a, titel), open = a.custom ? 'disabled' : `data-open="${a.filmId}"`;
  const beeld = zelfde ? '' : `<button class="vabeeld${a.soort === 'wilZien' ? ' laag' : ''}" ${open} aria-label="${esc(titel)}">${breedBeeld(a.filmId, titel, { custom: a.custom })}</button>`;
  return `${beeld}<div class="vaonder${zelfde ? ' smal' : ''}">${zelfde ? `<button class="vaposter" ${open} aria-label="${esc(titel)}">${bigPoster(a.filmId, titel)}</button>` : ''}
    <div class="vatekst"><b>${esc(titel)}</b>${a.citaat ? `<p class="citaat">${esc(maskeer(a.citaat))}</p>` : ''}</div><span class="vaknop">${m.voor}${schrijf(a)}${m.na}</span></div>`;
}
const itemHtml = (a, i, alle) => `<article class="vact">${kop(a)}${a.soort === 'lijst' ? lijstHtml(a) : filmHtml(a, i > 0 && !isGroot() && alle[i - 1].soort !== 'lijst' && alle[i - 1].filmId === a.filmId)}</article>`;

export function activiteitenHtml() {
  const s = bron().activiteiten();
  return standHtml(s, laadFout, 'vriendenOpnieuw')
    || (s.items.length ? s.items.map(itemHtml).join('') + (s.fout ? `<p class="vstand" role="status">${laadFout(s.fout)}</p>` : '') + (s.meer ? `<div class="vmeer">${button({ label: t(s.laadtMeer ? 'ui.laden' : 'vrienden.meer'), act: 'vrMeer', attrs: s.laadtMeer ? { disabled: 'disabled' } : {} })}</div>` : '')
      : leegHtml({ kop: tk('leeg'), tekst: tk('leegUitleg'), knop: button({ ...(bron().vrienden().lijst.length ? { label: t('chat.nieuwGesprek'), act: 'nieuwGesprek' } : { label: t('vrienden.echt.toevoegen'), act: toevoegActie() }), variant: 'pri' }) }));
}
