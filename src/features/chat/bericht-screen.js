// Berichten in een gesprek of groepschat: tekst, een film, een stemming. Alleen tekenen (rekenen: gesprek-logic.js).
import { esc } from '../../core/format.js';
import { t, locale, fmtDatum, fmtKlok } from '../../core/i18n/index.js';
import { docOf } from '../../core/films.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { avatar, gezicht, persoonKleur } from '../../ui/avatar.js';
import { cijferTekst } from '../../ui/stars.js';
import { svg } from '../../ui/icon.js';
import { bigPoster, breedBeeld } from '../film/parts.js';
import { meldKnop } from '../melden/screen.js';
import { kaartHtml } from '../quizprijs/kaart-screen.js';
import { tekstVan } from './lijst-screen.js';

const tk = (k, v) => t('chat.' + k, v), DAG = 864e5;
const hoofd = s => s.charAt(0).toLocaleUpperCase(locale()) + s.slice(1);
/** 'Vandaag', 'Gisteren', 'Zondag', en na een week '12 december' (in een ander jaar met het jaar erbij). */
function dagTekst(ms) {
  const dagen = Math.round((new Date().setHours(12, 0, 0, 0) - new Date(ms).setHours(12, 0, 0, 0)) / DAG);
  if (dagen < 2) return tk(dagen === 1 ? 'gisteren' : 'vandaag');
  return hoofd(fmtDatum(ms, dagen < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'long', ...(new Date(ms).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) }));
}
/** Het stuk van een bericht dat je aantikt voor de tijd en wat je ermee kunt. */
const tik = (b, open, klasse, html) => `<button class="${klasse}" data-bericht="${esc(b.id)}" aria-expanded="${open}">${html}<span class="vo">${fmtKlok(b.moment)}</span></button>`;
/** Een bericht van Fillem met een kaart (features/quizprijs): die krijgt de hele regel. Er kunnen knoppen in staan, dus het vak zelf is er geen. Een tik naast een
 *  knop geeft de tijd (gesprek-actions.js), en met het toetsenbord kan dat met de knop die eronder ligt. '' = een kaart die deze versie van de app niet kent. */
const metKaart = (b, open, kaart) => kaart && `<div class="gbkaart">${kaart}${tik(b, open, 'gbtik', '')}</div>`;

function filmHtml(b, open) {
  const titel = b.titel || t('ui.onbekendeFilm'), k = b.kijk, jij = b.van.jij;
  const kop = `<b>${esc(titel)}</b>${k?.r ? cijferTekst(k.r, { jij }) : ''}`, naar = `data-open="${b.filmId}" aria-label="${esc(tk('naarFilm', { t: titel }))}"`;
  if (jij) return `<div class="gmijn"><button ${naar}>${bigPoster(b.filmId, titel, 'w154')}</button>${tik(b, open, 'gtitel', kop)}</div>`;
  const d = docOf(b.filmId), op = !!d?.watch;
  return `<div class="gfilm"><button class="gbeeld" ${naar}>${breedBeeld(b.filmId, titel)}</button>${tik(b, open, 'gtitel', `<span>${kop}</span>${k?.citaat ? `<q class="citaat">${esc(maskeer(k.citaat))}</q>` : ''}`)}
    ${d?.logs.length ? '' : `<button class="gkijk" data-gkijk="${b.filmId}" aria-pressed="${op}">${svg(op ? 'check' : 'plus', 2.4)}<span>${op ? tk('opKijklijst') : t('ui.zetOpKijklijst')}</span></button>`}</div>`;
}

const stemHtml = b => `<div class="gstem"><b>${esc(b.van.jij ? b.stem.vraag : maskeer(b.stem.vraag))}</b><div>${b.stem.opties.map(o => {
  const aan = o.stemmen.some(p => p.jij), wie = o.stemmen.map(p => (p.jij ? t('vrienden.doen.jij') : p.naam)).join(', ');
  return `<button data-stem="${esc(b.id)}|${o.filmId}" aria-pressed="${aan}" aria-label="${esc(tk('stemOp', { t: o.titel }) + (wie ? ': ' + wie : ''))}">${bigPoster(o.filmId, o.titel, 'w185')}<span>${o.stemmen.map(p => avatar(p.naam, p.id, { maat: 28, jij: p.jij })).join('')}</span></button>`;
}).join('')}</div></div>`;

/** Dit lukt een volgende keer ook niet. 'kan-niet-sturen' wel, zodra je hier weer mag schrijven. */
const NOOIT = new Set(['niet-gevonden', 'leeg', 'te-lang', 'ongeldig']);
/** Onder een bericht: de tijd en wat je ermee kunt (na een tik), en bij een eigen bericht hoe het ervoor staat. dicht: je mag hier nu niet schrijven. */
function onder(b, open, gelezen, foutTekst, dicht) {
  const doen = b.status !== 'ok' || b.van.fillem ? '' : b.van.jij ? `<button data-bericht-weg="${esc(b.id)}">${tk('verwijder')}</button>` : meldKnop({ soort: 'bericht', doel: b.id, wie: b.van.gebruikersnaam, naam: b.van.naam, klasse: '' });
  const uit = [];
  if (open) uit.push(`<p class="bonder"><span aria-hidden="true">${fmtKlok(b.moment)}</span>${doen}</p>`);
  if (b.status === 'bezig') uit.push(`<p class="bonder">${tk('bezig')}</p>`);
  if (b.status === 'mislukt') uit.push(`<p class="bonder mis"><span>${foutTekst(b.fout)}</span><span class="bdoen">${dicht || NOOIT.has(b.fout) ? '' : `<button data-bericht-opnieuw="${esc(b.id)}">${tk('opnieuwSturen')}</button>`}<button data-bericht-weg="${esc(b.id)}">${tk('verwijder')}</button></span></p>`);
  if (gelezen) uit.push(`<p class="bonder">${tk('gelezen')}</p>`);
  return uit.join('');
}

function berichtHtml({ b, eerste, laatste }, { groep, open, gelezen, foutTekst, gesprek, dicht }) {
  const jij = b.van.jij, weg = b.verwijderd || b.verborgen, aan = open === b.id && !weg;   // is het bericht weg, dan valt er ook niets meer te melden
  let html, vol = false;
  if (weg) html = `<p class="gbub weg">${tk(b.verwijderd ? 'verwijderd' : 'verborgen')}</p>`;
  else if (b.kaart) vol = !!(html = metKaart(b, aan, kaartHtml(b, gesprek)));
  else html = (b.stem ? stemHtml(b) : '') + (b.filmId != null ? filmHtml(b, aan) : '') + (b.tekst ? tik(b, aan, 'gbub', esc(tekstVan(b))) : '');
  html ||= `<p class="gbub weg">${tk('onbekend')}</p>`;   // een soort bericht van een nieuwere versie van de app
  const wie = jij ? `<span class="vo">${t('vrienden.ik')}</span>` : groep && eerste ? `<b class="gwie" style="--c:${persoonKleur(b.van)}">${esc(b.van.naam)}</b>` : `<span class="vo">${esc(b.van.naam)}</span>`;
  const teken = !groep || jij ? '' : laatste ? gezicht(b.van, 28) : '<span class="gplek"></span>';
  return `<li class="gb${jij ? ' jij' : ''}${eerste ? ' eerst' : ''}${laatste ? ' eind' : ''}${b.stem || b.filmId != null ? ' breed' : ''}${vol ? ' vol' : ''}">${teken}<div>${wie}${html}${onder(b, aan, gelezen === b.id, foutTekst, dicht)}</div></li>`;
}

/** regels (gesprek-logic.js) → HTML. opt: {groep, open: id van het aangetikte bericht, gelezen: id, foutTekst, gesprek: id van het gesprek, dicht: je mag er niet schrijven} */
export const regelsHtml = (regels, opt) => `<ol>${regels.map(r => (r.soort === 'dag' ? `<li class="gdag">${esc(dagTekst(r.ms))}</li>`
  : r.soort === 'nieuw' ? `<li class="gstreep">${tk('nieuwStreep', { n: r.n })}</li>` : berichtHtml(r, opt))).join('')}</ol>`;
