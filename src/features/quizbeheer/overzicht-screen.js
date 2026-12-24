// Het blok 'Filmquiz' in Instellingen, en het overzicht van alle weken (venster quizBeheer). Alleen tekenen.
import { esc } from '../../core/format.js';
import { keepTop, topS } from '../../core/sheets.js';
import { button } from '../../ui/button.js';
import { sectieKop } from '../../ui/balk.js';
import { openScherm } from '../../ui/scherm.js';
import { faseVan } from '../quiz/klok.js';
import { genreOver } from '../quiz/genres.js';
import { huidigePrijs, weekVanNu } from './taken.js';
import { heleWeek, isOud, laad, magHier, nu, stand, taken, weken } from './logic.js';
import { datumTekst, wanneer } from './tijd.js';
import { foutTekst, genreKop, kort, naamVan, standKop, taakKop, taakZin, tk, weekNaam } from './woorden.js';
import { attr, foutRegel, foutVan, kopDeel, laadt, regel, tijdUitleg, uitklap } from './delen.js';
import { klaarzetRegels, taakDeel, taakNaar } from './week-screen.js';

const hertekenBlok = () => { if (topS()?.k === 'settings') keepTop() };
/** Eén regel in Instellingen: het eerste wat er nog moet. */
function blokZin() {
  const { beheer, fout } = stand(), [taak] = taken(); if (!beheer) return fout ? foutTekst(fout) : tk('laden');
  return taak ? taakZin(taak, nu()) : tk(beheer.aan ? 'blok.klaar' : 'blok.uit');
}
/** Het blok in Instellingen (slot 'acties'): niets als je geen beheerder bent. */
export function quizBlok() {
  if (!magHier(hertekenBlok)) return '';
  if (isOud()) laad().then(hertekenBlok);
  return `${sectieKop(tk('titel'))}<p class="small">${blokZin()}</p><div class="acts">${button({ label: tk('open'), act: 'qbOpen' })}</div>`;
}

/** De week van nu, in een paar regels. */
function weekDeel(q, minimum) {
  const t = nu(), week = attr('qb-week', q.id), kop = sectieKop(weekNaam(q, t), `<button ${week}>${tk('alles')}</button>`), genre = regel({ wat: tk('rij.genre'), klaar: true, waarde: genreKop(q), naar: week });
  const quiz = regel({ wat: tk('rij.quiz'), waarde: wanneer(q.startOp, t), naar: week }); if (q.afgezegd) return kop + genre + regel({ wat: tk('rij.quiz'), waarde: kort(q, t), naar: week });
  if (t < q.startOp) return kop + genre + klaarzetRegels(q, minimum) + quiz;
  const p = huidigePrijs(heleWeek(q.id)), mensen = q.spelers ?? q.bezet;
  return kop + regel({ wat: tk('rij.genre'), waarde: genreKop(q), naar: week }) + regel({ wat: tk(q.uitslag ? 'rij.spelers' : 'rij.mensen'), waarde: mensen, naar: mensen ? attr('qb-spelers', q.id) : '' })
    + (q.uitslag ? regel({ wat: tk('rij.kaartjes'), waarde: kort(q, t), bij: p ? naamVan(p) : '', naar: week }) : regel({ wat: tk('rij.uitslag'), waarde: wanneer(q.uitslagOp, t), naar: week }));
}
/** Een week in de lijst. */
const weekRij = q => regel({ wat: genreKop(q), bij: datumTekst(q.startOp), waarde: kort(q, nu()), naar: attr('qb-week', q.id) });
/** Dezelfde week als je er een wilt overslaan: een schakelaar per week. */
const doorRij = q => `<label class="switch mini qbdoor"><span><b>${genreKop(q)}</b><small>${datumTekst(q.startOp)}</small></span><input type="checkbox" ${attr('qb-door', q.id)}${q.afgezegd ? '' : ' checked'}><span class="sw"></span></label>`;
function andereWeken(d, lijst) {
  if (!lijst.length) return '';
  return `${sectieKop(tk('andere'), `<button data-act="qbOverslaan" aria-pressed="${!!d.overslaan}">${tk(d.overslaan ? 'klaar' : 'overslaan')}</button>`)}${d.overslaan ? `<p class="small qbtegen">${tk('overslaanUitleg')}</p>${lijst.map(doorRij).join('')}${foutVan(d, 'door')}` : lijst.map(weekRij).join('')}`;
}
const schakelaar = aan => `<label class="switch"><span><b>${tk('aan.titel')}</b><small>${tk(aan ? 'aan.aan' : 'aan.uit')}</small></span><input type="checkbox" id="qb-aan"${aan ? ' checked' : ''}><span class="sw"></span></label>`;

/** Bovenaan: het dringendste, of dat alles klaarstaat. Wordt er op dit moment gespeeld, dan gaat dat voor: de films van volgende week kunnen wachten. */
function bovenaan(q, eerste) {
  if (eerste && !(q && faseVan(q, nu()) === 'bezig')) return taakDeel(eerste, { q });
  return kopDeel(q ? standKop(q, nu(), heleWeek(q.id)) : { kop: tk('stand.geenWeek'), zin: tk('stand.vanzelf') });
}
/** Venster 'quizBeheer'. desc: {overslaan, oud, fout}. */
export function drawQuizBeheer(d) {
  const { beheer, fout } = stand(), kop = { titel: tk('titel') }; if (!beheer) return openScherm(kop, laadt(fout), { smal: true });
  const t = nu(), alle = weken(), q = weekVanNu(alle, t), [eerste, ...meer] = taken(), later = alle.filter(x => x !== q && t < x.sluitOp), eerder = alle.filter(x => t >= x.sluitOp).reverse();
  const ook = meer.filter(x => x.q !== q && x.q.uitslag);   // de films en vragen van andere weken staan al bij die week
  const uit = !beheer.aan, leeg = uit && !eerste && !(q?.bezet > 0 && t < q.sluitOp);
  openScherm(kop, `${fout ? `<div class="qbmislukt">${foutRegel(fout)}<button class="linkbtn" data-act="qbLaad">${tk('opnieuw')}</button></div>` : ''}${leeg ? kopDeel({ kop: tk('stand.uit'), zin: tk('aan.leeg') }) + schakelaar(false) + foutVan(d, 'aan') : bovenaan(q, eerste)}
    ${ook.map(x => regel({ wat: taakKop(x, t, heleWeek(x.q.id)).kop, bij: tk('ook', { genre: esc(genreOver(x.q.genre)) }), waarde: '', naar: taakNaar(x) })).join('')}
    ${q ? weekDeel(q, beheer.minimum) : ''}${andereWeken(d, later)}
    ${eerder.length ? uitklap('qbOud', tk('eerder'), d.oud) + (d.oud ? eerder.map(weekRij).join('') : '') : ''}
    ${leeg ? '' : schakelaar(beheer.aan) + foutVan(d, 'aan')}${tijdUitleg(t)}`, { smal: true });
}
