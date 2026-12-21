// Het profiel van een ander (fase 2, blok S3): de sheet 'vriend' (kop, jullie relatie, knoppen uit S2, en daaronder
// getallen, lijsten en films als je die mag zien) en de sheet 'lijstVan'. Vormgeving bewust eenvoudig: de echte komt in
// de ontwerpfase. Alleen tekenen; wat de knoppen doen staat in index.js.
import { esc, fmtR } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { openSheet } from '../../core/sheets.js';
import { colorOf } from '../../core/rating-color.js';
import { button } from '../../ui/button.js';
import { avatar } from '../../ui/avatar.js';
import { starI } from '../../ui/icon.js';
import { posterBadge } from '../../ui/stars.js';
import { card4, phHtml } from '../film/parts.js';
import { listCover } from '../lijsten/screen.js';
import { persoon, sindsDatum } from './echt-logic.js';
import { profielVanStand, laadProfielVan, statsVan, filmsVan, lijstenVan, lijstVan, titelVan, reviewsVan, EERST } from './profielvan-logic.js';
import { reviewsAan } from '../reviews/logic.js';
import { reviewInProfiel } from '../reviews/screen.js';
import { meldKnop } from '../melden/screen.js';
import { chatAan } from '../chat/logic.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';

const tk = (k, v) => t('vrienden.echt.' + k, v);
const knop = (label, attr, naam, variant = '') => button({ label: tk(label), variant, attrs: { ['data-' + attr]: naam } });

/** Een film in het raster. Eigen films van een ander kun je niet openen (die bestaan alleen bij hem); hun titel heeft
 * die ander zelf getypt, dus door het woordfilter (net als reviews en berichten). */
const kaart = d => { if (!d.custom) return card4(d.id, d.t, d.rating, false); const t2 = maskeer(d.t);
  return `<div class="g4">${phHtml(t2, false)}${posterBadge(d.rating)}<b>${esc(t2)}</b></div>` };
/** Een lijst van een ander: de naam en de titels van eigen films (in de omslag) door het woordfilter. */
const gefilterd = L => ({ ...L, name: maskeer(L.name), items: L.items.map(it => (Number(it.id) >= 1e11 && it.t ? { ...it, t: maskeer(it.t) } : it)) });

function getallen(s, kijklijst) {
  return `<div class="ptiles" style="margin-top:var(--ruimte-4)"><div class="ptile"><span class="num">${s.seen}</span><small>${t('profiel.gezien', { n: s.seen })}</small></div>
    <div class="ptile"><span class="num" style="color:${s.avg ? colorOf(s.avg) : 'var(--kleur-tekst-zacht)'}">${s.avg ? starI + fmtR(s.avg) : '–'}</span><small>${t('profiel.gemiddeld')}</small></div>
    <div class="ptile"><span class="num">${s.inYear}</span><small>${t('profiel.inJaar', { y: s.year })}</small></div></div>
    ${kijklijst ? `<p class="small">${tk('pv.kijklijst', { n: s.watch })}</p>` : ''}`;
}

function lijstenRij(naam) {
  const ls = lijstenVan(naam).map(gefilterd); if (!ls.length) return '';
  return `<h2 class="sec">${tk('pv.lijsten')}</h2><div class="hscroll lists">${ls.map(L => `<button class="lcard" data-pv-lijst="${esc(L.id)}">${listCover(L)}<b>${esc(L.name)}</b><small>${t('lijsten.aantal', { n: L.items.length })}</small></button>`).join('')}</div>`;
}

/** Openbare reviews (S4): de nieuwste drie, en een knop naar de sheet 'reviewsVan' met alles. */
const IN_PROFIEL = 3, PER_KEER = 50;
function reviewsDeel(naam) {
  const alle = reviewsAan() ? reviewsVan(naam) : []; if (!alle.length) return '';
  return `<h2 class="sec">${t('reviews.inProfiel')}</h2><div class="revs">${alle.slice(0, IN_PROFIEL).map(r => reviewInProfiel(r, naam)).join('')}</div>
  ${alle.length > IN_PROFIEL ? `<div class="acts">${button({ label: t('reviews.alle', { n: alle.length }), act: 'pvReviews' })}</div>` : ''}`;
}

/** Sheet 'reviewsVan': alle openbare reviews van iemand, per PER_KEER. desc: {naam, weergavenaam, n} */
export function drawReviewsVan(desc) {
  const alle = reviewsVan(desc.naam), n = desc.n || PER_KEER;
  openSheet(`<h3 class="mq">${esc(t('reviews.vanTitel', { naam: desc.weergavenaam || desc.naam }))}</h3><div class="sub">@${esc(desc.naam)}</div>
  <div class="revs">${alle.slice(0, n).map(r => reviewInProfiel(r, desc.naam)).join('')}</div>
  ${alle.length > n ? `<button class="more" data-act="pvReviewsMeer">${t('film.revMeer')}</button>` : ''}`, { tall: true });
}

function filmsDeel(desc) {
  const sort = desc.sort === 'datum' ? 'datum' : 'cijfer', alle = filmsVan(desc.naam, sort), n = desc.n || EERST;
  if (!alle.length) return `<h2 class="sec">${t('profiel.films0')}</h2><p class="small">${tk('pv.geenFilms')}</p>`;
  return `<h2 class="sec">${t('profiel.films0')}</h2>
  <div class="csort">${['cijfer', 'datum'].map(k => `<button class="pill${sort === k ? ' on' : ''}" data-pv-sort="${k}">${t('profiel.sort.' + k)}</button>`).join('')}</div>
  <div class="g4grid">${alle.slice(0, n).map(kaart).join('')}</div>
  ${alle.length > n ? `<div class="acts">${button({ label: tk('pv.meer', { n: alle.length - n }), act: 'pvMeer' })}</div>` : ''}`;
}

/** Wat je kunt doen, afhankelijk van jullie relatie (bovenaan), en ontvrienden/blokkeren (onderaan, met bevestiging). */
function knoppen(desc, status) {
  const n = desc.naam;
  if (status === 'jezelf') return '';
  const hoofd = status === 'binnen' ? knop('accepteren', 'vr-ja', n, 'pri') + knop('weigeren', 'vr-nee', n)
    : status === 'verstuurd' ? knop('intrekken', 'vr-in', n)
    : status === 'vrienden' ? (chatAan() ? button({ label: t('chat.chatten'), variant: 'pri', attrs: { 'data-ch-met': n } }) : '')   // S7
    : knop('vraag', 'vr-vraag', n, 'pri');
  return hoofd ? `<div class="vr-twee">${hoofd}</div>` : '';
}
function onderaan(desc, status, naam) {
  if (status === 'jezelf') return '';
  const uit = desc.bezig ? { disabled: 'disabled' } : {};
  if (desc.bevestig === 'blokkeren') return `<p class="small">${tk('blokkerenUitleg', { naam })}</p><div class="acts">${button({ label: tk('blokkerenJa'), act: 'vriendBlokkeer', variant: 'dng', attrs: uit })}</div>`;
  if (desc.bevestig === 'ontvrienden') return `<p class="small">${tk('ontvriendenUitleg', { naam })}</p><div class="acts">${button({ label: tk('ontvriendenJa'), act: 'vriendOntvriend', variant: 'dng', attrs: uit })}</div>`;
  return `<div class="acts">${status === 'vrienden' ? button({ label: tk('ontvrienden'), act: 'vriendOntvriend' }) : ''}${button({ label: tk('blokkeren'), act: 'vriendBlokkeer', variant: 'dng' })}${meldKnop({ soort: 'profiel', doel: desc.naam, wie: desc.naam, klasse: 'btn' })}</div>`;
}

/** Sheet 'vriend': het profiel van iemand. desc: {naam, bevestig, bezig, n, sort}. herteken: opnieuw tekenen als er iets binnen is. */
export function drawVriend(desc, herteken) {
  laadProfielVan(desc.naam, herteken);
  const s = profielVanStand(desc.naam), uitLijst = persoon(desc.naam);
  const p = s.profiel || uitLijst, status = s.profiel ? s.profiel.relatie : uitLijst.status, naam = esc(p.weergavenaam);
  const regel = status === 'vrienden' && uitLijst.sinds ? tk('sinds', { datum: sindsDatum(uitLijst.sinds) }) : status && status !== 'jezelf' ? tk('status.' + status) : '';
  let inhoud;
  if (s.stand === 'laden') inhoud = `<p class="small" role="status">${tk('pv.laden')}</p>`;
  else if (s.stand === 'weg') inhoud = `<p class="small">${tk('pv.weg')}</p>`;
  else if (s.stand === 'fout') inhoud = `<p class="small">${tk('fout.' + s.fout)}</p><div class="acts">${button({ label: tk('opnieuw'), act: 'pvOpnieuw' })}</div>`;
  else if (!s.profiel.films_zichtbaar) inhoud = `<div class="notice"><span>${tk('pv.prive', { naam })}</span></div>`;
  else if (!s.compleet) inhoud = `<p class="small" role="status">${tk('pv.filmsLaden')}</p>`;
  else inhoud = getallen(statsVan(desc.naam), s.profiel.kijklijst_zichtbaar) + lijstenRij(desc.naam) + reviewsDeel(desc.naam) + filmsDeel(desc);
  const bio = s.profiel?.bio ? `<p class="vr-bio">${esc(s.profiel.bio)}</p>` : '';
  openSheet(`<div class="chead">${avatar(p.weergavenaam, p.gebruikersnaam)}<div><h3 class="mq">${naam}</h3><div class="sub" style="margin-top:0">@${esc(p.gebruikersnaam)}</div></div></div>
  ${bio}${regel ? `<p class="small">${esc(regel)}</p>` : ''}${s.stand === 'weg' ? '' : knoppen(desc, status)}
  ${inhoud}${s.stand === 'weg' ? '' : onderaan(desc, status, naam)}`, { tall: true });
}

/** Sheet 'lijstVan': een lijst van iemand anders. desc: {naam, id} */
export function drawLijstVan(desc) {
  const L0 = lijstVan(desc.naam, desc.id), L = L0 && gefilterd(L0);
  if (!L) { openSheet(`<p class="small">${tk('pv.lijstWeg')}</p>`); return }
  const items = L.items.map(it => ({ id: Number(it.id), custom: Number(it.id) >= 1e11, t: it.t || '', rating: null }))
    .map(d => ({ ...d, t: titelVan(d) }));
  openSheet(`<h3 class="mq">${esc(L.name)}</h3><div class="sub">@${esc(desc.naam)} · ${t('lijsten.aantal', { n: L.items.length })}</div>
  ${meldKnop({ soort: 'lijst', doel: L.id, wie: desc.naam })}
  ${items.length ? `<div class="g4grid">${items.map(kaart).join('')}</div>` : `<p class="small">${tk('pv.lijstLeeg')}</p>`}`, { tall: true });
}
