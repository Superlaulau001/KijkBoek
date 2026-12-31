// De bioscoopzaal van een groep: het doek, de regel over de film en de stoelen. Alleen tekenen (wie waar zit: logic.js).
import { esc } from '../../core/format.js';
import { $, zetHtml } from '../../core/dom.js';
import { t, fmtMoment } from '../../core/i18n/index.js';
import { docOf } from '../../core/films.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { avatar } from '../../ui/avatar.js';
import { button } from '../../ui/button.js';
import { svg } from '../../ui/icon.js';
import { cijferTekst } from '../../ui/stars.js';
import { breedBeeld, addwBtn } from '../film/parts.js';
import { bron } from '../vrienden/bron.js';
import { ikPersoon } from '../vrienden/ik.js';
import { zaalRijen, zaalHoogte } from './logic.js';

const tk = (k, v) => t('groepen.' + k, v);
/** Kun je naar iemand toe? In het echt naar elk lid (zo kun je vrienden worden), in het voorbeeld alleen naar je vrienden. */
export const teOpenen = p => !p.jij && (p.vriend || !bron().voorbeeld);
export const naamBij = p => (p.jij ? tk('Jij') : p.naam);
/** De titel; een zelf toegevoegde film van een ander heeft die zelf getypt, dus door het woordfilter. */
export const titelBij = a => a.titel ? (a.custom && !a.wie.jij ? maskeer(a.titel) : a.titel) : t('ui.onbekendeFilm');
/** Kun je de film openen? Een zelf toegevoegde film van een ander bestaat alleen daar. */
export const opent = a => !a.custom || a.wie.jij;

/** Ophalen lukte niet, of het loopt nog: dat staat er, met een knop. mis = 'laden' of de soort fout. */
export const misHtml = mis => (mis === 'laden' ? `<p role="status">${t('ui.laden')}</p>` : `<p role="status">${tk('fout.' + mis)}</p>${button({ label: t('vrienden.echt.opnieuw'), act: 'groepOpnieuw' })}`);
function doek(s) {
  if (s?.mis) return `<div class="gdoek dicht mis">${misHtml(s.mis)}</div>`;
  const f = s?.film, tekst = s?.prive ? tk('prive', { naam: s.wie.naam }) : s && !f ? tk(s.wie.jij ? 'jijNiets' : 'niets', { naam: s.wie.naam }) : '';
  if (!f) return `<div class="gdoek dicht"><p>${esc(tekst)}</p></div>`;
  const zin = f.citaat && (s.wie.jij ? f.citaat : maskeer(f.citaat)), titel = titelBij(f);
  const binnen = `${breedBeeld(f.filmId, titel, { custom: f.custom, doek: true })}${zin ? `<span class="gzin"><q class="citaat">${esc(zin)}</q></span>` : ''}`;
  return opent(f) ? `<button class="gdoek" data-open="${f.filmId}" aria-label="${esc(t('chat.naarFilm', { t: titel }))}">${binnen}</button>` : `<div class="gdoek">${binnen}</div>`;
}
function regel(s) {
  const f = s?.film; if (!f) return '';
  const p = s.wie, wie = esc(tk('wieWanneer', { naam: naamBij(p), w: fmtMoment(f.gezienOp ?? f.moment) })), d = !p.jij && !f.custom ? docOf(f.filmId) : null, mijn = d?.logs.length ? d.rating : null;
  const rechts = p.jij || f.custom ? '' : d?.logs.length ? (mijn ? `<span class="gjij">${tk('jij')} ${cijferTekst(mijn, { jij: true })}</span>` : '') : addwBtn(f.filmId);
  return `<div class="gwat"><b>${esc(titelBij(f))}</b>${teOpenen(p) ? `<button data-vriend="${esc(p.id)}">${wie}</button>` : `<span>${wie}</span>`}</div>${cijferTekst(f.r, { jij: p.jij, groot: true })}${rechts}`;
}

const stoel = (s, gekozen) => (s === null ? '<span class="zst leeg" aria-hidden="true"><i></i></span>'
  : s === 'plus' ? `<button class="zst leeg" data-act="groepPlus" aria-label="${tk('plus')}"><i>${svg('plus', 2.4)}</i></button>`
  : `<button class="zst${s.wie.goud ? ' goud' : ''}${s.prive ? ' dicht' : ''}" data-stoel="${esc(s.wie.id)}" aria-pressed="${gekozen === s.wie.id}">${avatar(s.wie.naam, s.wie.id, { maat: 46, jij: s.wie.jij })}<i>${esc(naamBij(s.wie))}</i>${s.wie.goud ? `<span class="vo">, ${tk('goud')}</span>` : ''}</button>`);

/** Jouw eigen gouden stoel, los van de zaal: na het importeren, of om te laten zien wat je ervoor krijgt. Alleen een plaatje, dus zet in woorden ernaast wat het is. */
export const goudenStoel = () => { const ik = ikPersoon(); return `<span class="zst goud" aria-hidden="true">${avatar(ik.naam, ik.id, { maat: 46, jij: true })}<i>${tk('Jij')}</i></span>` };

/** Doek, filmregel en zaal. gekozen = id van de gekozen persoon, naam = van de groep. */
export function zaalHtml(zaal, gekozen, naam) {
  const s = zaal.find(x => x.wie.id === gekozen), rijen = zaalRijen(zaal), hoog = zaalHoogte(rijen.length);
  return `<div id="g-doek">${doek(s)}</div><div class="gwand"><div id="g-regel" class="gregel" aria-live="polite">${regel(s)}</div>
    <div class="zaal${hoog === null ? ' rol' : ''}" id="g-zaal"${hoog === null ? '' : ` style="height:${hoog}px"`} role="group" aria-label="${esc(tk('iedereen', { naam, wie: tk('mensen', { n: zaal.length }) }))}"><div class="zrijen">${rijen.map((r, i) => `<div class="zaalrij" style="z-index:${i + 1}">${r.map(x => stoel(x, gekozen)).join('')}</div>`).join('')}</div></div></div>`;
}
/** Een andere stoel: alleen doek en regel wisselen, de zaal blijft staan waar hij stond. */
export function kiesStoel(zaal, id) {
  const s = zaal.find(x => x.wie.id === id); if (!s || !$('#g-doek')) return;
  zetHtml($('#g-doek'), doek(s)); zetHtml($('#g-regel'), regel(s));
  document.querySelectorAll('#g-zaal [data-stoel]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.stoel === id)));
}
