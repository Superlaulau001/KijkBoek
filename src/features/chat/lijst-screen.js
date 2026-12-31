// De lijst met gesprekken: één rij per gesprek (1-op-1 of groep), en de delen Chat en Ongelezen van de Vrienden-tab.
import { esc } from '../../core/format.js';
import { t, fmtKort } from '../../core/i18n/index.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { avatar, gezicht, groepsTeken } from '../../ui/avatar.js';
import { svg } from '../../ui/icon.js';
import { poster, phHtml } from '../film/parts.js';
import { bron } from '../vrienden/bron.js';
import { leegHtml, standHtml, laadFout } from '../vrienden/stand.js';
import { bovenaan } from '../vrienden/naast.js';
import { isStil } from '../vrienden/delen.js';
import { kaartRegel } from '../quizprijs/kaart-screen.js';
import { loepVraag } from '../../ui/loep.js';
import { roepnaam, zoekGesprekken, zoekMensen } from './gesprek-logic.js';
import { penHtml } from './pen.js';

const tk = (k, v) => t('chat.' + k, v);
/** Wat een ander schreef gaat door het woordfilter; wat jij of Fillem zelf schreef niet. */
export const tekstVan = b => (b.van.jij || b.van.fillem ? b.tekst : maskeer(b.tekst));
/** Hoeveel je nog niet las. Boven de 99 doet het precieze aantal er niet meer toe: in een volle quizgroep zijn het er zo duizend. */
export const teller = (n, stil = false) => (n ? `<span class="vteller${stil ? ' stil' : ''}"><span class="vo">${tk('ongelezen', { n: n > 99 ? '99+' : n })}</span><span aria-hidden="true">${n > 99 ? '99+' : n}</span></span>` : '');

/** Een groep die je dempte: daar krijg je geen meldingen van. */
export const stilTeken = aan => (aan ? `<span class="vstil">${svg('mute', 2)}<span class="vo">${tk('gedempt')}</span></span>` : '');

/** Eén regel over het laatste bericht: 'Sara: Ik neem popcorn mee', 'Jij: …', 'Stuurde Flow' of de vraag van een stemming. In een groep staat er een naam voor,
 *  maar alleen het eerste woord: een lange naam zou het bericht zelf uit de regel duwen. */
export function voorproef(b, inGroep) {
  if (!b) return tk('nogLeeg');
  const wie = b.van.jij ? tk('lijstJij') : inGroep ? roepnaam(b.van.naam) : '', met = x => (wie ? tk('lijstVan', { naam: wie, x }) : x);
  if (b.verwijderd || b.verborgen) return met(tk(b.verwijderd ? 'verwijderd' : 'verborgen'));
  if (b.kaart) return met(kaartRegel(b) || tk('onbekend'));
  if (b.stem) return b.van.jij ? b.stem.vraag : maskeer(b.stem.vraag);
  if (b.filmId != null && !b.tekst) return wie ? tk('naamStuurde', { naam: wie, t: b.titel }) : tk('stuurdeFilm', { t: b.titel });
  return met(b.tekst ? tekstVan(b) : tk('onbekend'));   // onbekend: een soort bericht van een nieuwere versie van de app
}

/** De regel onder de naam. Kwam je laatste bericht niet aan, dan staat dat er: anders denk je dat het verstuurd is. → html */
export const regelVan = l => (l.mislukt ? `<span class="mis">${esc(tk('lijstMis', { x: l.mislukt.tekst || l.mislukt.titel }))}</span>` : `<span>${esc(voorproef(l.laatste, !!l.groep))}</span>`);
const naamVan = l => (l.groep ? maskeer(l.groep.naam) : l.met.naam);
function rijHtml(l) {
  const f = l.film, stil = isStil(l), nieuw = l.ongelezen && !stil;
  return `<li><button class="vrij${nieuw ? ' nieuw' : ''}" data-gesprek="${esc(l.id)}">${l.groep ? groepsTeken(l.groep.leden, 54) : gezicht(l.met, 54)}
    <span class="vrt"><span class="vrk"><b>${esc(naamVan(l))}</b>${stilTeken(l.gedempt)}<span>${fmtKort(l.moment)}</span></span><span class="vrl">${regelVan(l)}${teller(l.ongelezen, stil)}</span></span>
    ${f ? `<span class="vrp">${poster(f.id, 'w92', f.titel) || phHtml(f.titel, true)}<span class="vo">${esc(tk('over', { t: f.titel }))}</span></span>` : ''}</button></li>`;
}
/** Wie jou vroeg: tik = zijn profiel, met rechts nee en ja. */
const verzoekHtml = p => `<li class="vverzoek"><button class="vvwie" data-vriend="${esc(p.id)}">${avatar(p.naam, p.id, { maat: 54 })}<span><b>${esc(p.naam)}</b><span>${t('vrienden.wilVrienden')}</span></span></button>
  <button data-vr-nee="${esc(p.id)}" aria-label="${esc(t('vrienden.weiger', { naam: p.naam }))}">${svg('x', 2.2)}</button><button class="ja" data-vr-ja="${esc(p.id)}" aria-label="${esc(t('vrienden.accepteer', { naam: p.naam }))}">${svg('check', 2.6)}</button></li>`;

/** Alleen de open verzoeken (bovenaan Activiteiten als er geen chat is, en in Zoeken onder Vrienden). */
export const verzoekenHtml = () => { const v = bron().verzoeken(); return v.length ? `<ul class="vrijen">${v.map(verzoekHtml).join('')}</ul>` : '' };

/** De rijen: wat ongelezen is, dan open verzoeken, dan de rest (alles nieuwste eerst). */
function lijstHtml(rest, q = '') {
  const s = bron().gesprekken(), nieuw = s.lijst.filter(bovenaan), v = bron().verzoeken();
  if (s.stand !== 'ok') return { ...s, n: 0 };
  if (q) { const raak = [...zoekMensen(v, q).map(verzoekHtml), ...zoekGesprekken(s.lijst, q, naamVan).map(rijHtml)]; return { stand: 'ok', n: raak.length, html: `<ul class="vrijen">${raak.join('')}</ul>` } }
  const rijen = [...nieuw.map(rijHtml), ...v.map(verzoekHtml), ...(rest ? s.lijst.filter(l => !bovenaan(l)).map(rijHtml) : [])];
  return { stand: 'ok', n: rijen.length, html: `<ul class="vrijen">${rijen.join('')}</ul>` };
}

export function chatDeel() {
  const q = loepVraag('gesprekken'), s = lijstHtml(true, q);
  return (standHtml(s, laadFout, 'chatsOpnieuw') || (s.n ? s.html : q ? `<p class="nleeg" role="status">${tk('zoekGeen')}</p>` : leegHtml({ kop: tk('geenKop'), tekst: tk('geenUitleg') })))
    + penHtml();
}
export function ongelezenDeel() {
  const s = lijstHtml(false);
  return standHtml(s, laadFout, 'chatsOpnieuw') || (s.n ? s.html : leegHtml({ staat: 'blij', kop: tk('bij'), tekst: tk('bijUitleg') }));
}
