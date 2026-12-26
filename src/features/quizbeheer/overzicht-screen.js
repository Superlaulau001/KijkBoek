// Het blok 'Filmquiz' in Instellingen, en het overzicht van alle weken (venster quizBeheer). Alleen tekenen.
import { esc } from '../../core/format.js';
import { keepTop, topS } from '../../core/sheets.js';
import { zodraLos } from '../../core/vinger.js';
import { button } from '../../ui/button.js';
import { sectieKop } from '../../ui/balk.js';
import { openScherm } from '../../ui/scherm.js';
import { faseVan } from '../quiz/klok.js';
import { genreOver } from '../quiz/genres.js';
import { huidigePrijs, prijsStand, weekVanNu } from './taken.js';
import { heleWeek, isOud, laad, magHier, nu, stand, taken, weken } from './logic.js';
import { alleenHier } from './vragen.js';
import { filmsHier } from './films.js';
import { datumTekst, wanneer } from './tijd.js';
import { foutTekst, genreKop, kort, naamVan, standKop, taakKop, taakZin, tk, weekNaam } from './woorden.js';
import { attr, foutVan, kopDeel, laadt, misRegel, regel, tijdUitleg, uitklap } from './delen.js';
import { klaarzetRegels, taakDeel, taakNaar } from './week-screen.js';

const tekenBlok = () => { if (topS()?.k === 'settings') keepTop() };
/** Zodra er geen vinger op het scherm ligt: anders verdwijnt de knop die je net indrukt. */
export const hertekenBlok = () => zodraLos(tekenBlok);
/** Eén regel in Instellingen: het eerste wat er nog moet. */
function blokZin() {
  const { beheer, fout } = stand(), [taak] = taken(alleenHier, filmsHier); if (!beheer) return fout ? foutTekst(fout) : tk('laden');
  return taak ? taakZin(taak, nu()) : tk(beheer.aan ? 'blok.klaar' : 'blok.uit');
}
/** Het blok in Instellingen (slot 'acties'): niets als je geen beheerder bent. */
export function quizBlok() {
  if (!magHier(hertekenBlok)) return '';
  if (isOud()) laad().then(hertekenBlok);
  return `${sectieKop(tk('titel'))}<p class="small">${blokZin()}</p><div class="acts">${button({ label: tk('open'), act: 'qbOpen' })}</div>`;
}

// ---------- de week van nu ----------
function weekDeel(q, minimum) {
  const t = nu(), naar = attr('qb-week', q.id), kop = sectieKop(weekNaam(q, t), `<button ${naar}>${tk('alles')}</button>`);
  const genre = klaar => regel({ wat: tk('rij.genre'), klaar, waarde: genreKop(q), naar });
  if (q.afgezegd) return kop + genre() + regel({ wat: tk('rij.quiz'), waarde: kort(q, t), naar });
  const zonder = q.kaartjes ? '' : regel({ wat: tk('rij.kaartjes'), klaar: true, waarde: tk('zonder.geen'), naar });
  const speelt = { wat: tk('rij.quiz'), klaar: null, waarde: wanneer(q.startOp, t), naar };
  if (t < q.startOp) return kop + genre(true) + zonder + klaarzetRegels(q, minimum) + regel(speelt);
  const mensen = q.spelers ?? q.bezet, heel = heleWeek(q.id), p = huidigePrijs(heel);
  const wie = regel({ wat: tk(q.uitslag ? 'rij.spelers' : 'rij.mensen'), waarde: mensen, naar: mensen ? attr('qb-spelers', q.id) : '' });
  if (!q.uitslag) return kop + genre() + wie + regel({ wat: tk('rij.uitslag'), waarde: wanneer(q.uitslagOp, t), naar });
  const wint = p && prijsStand(q, t, heel) !== 'eruit';   // bij 'Geen winnaar' hoort geen naam
  const prijs = q.kaartjes ? { waarde: kort(q, t, heel), bij: wint ? naamVan(p) : '' } : { waarde: tk('zonder.geen') };
  return kop + genre() + wie + regel({ wat: tk('rij.kaartjes'), ...prijs, naar });
}
/** Bovenaan: het dringendste, of dat alles klaarstaat. */
function bovenaan(q, eerste) {
  if (eerste) return taakDeel(eerste, { q });
  return kopDeel(q ? standKop(q, nu(), heleWeek(q.id)) : { kop: tk('stand.geenWeek'), zin: tk('stand.vanzelf') });
}

// ---------- de andere weken ----------
const weekBij = q => datumTekst(q.startOp) + (q.kaartjes ? '' : ', ' + tk('zonder.lijst'));
/** Wat er van die week alleen op dit toestel staat: vragen, of films. */
const hierVan = q => alleenHier(q.id) || filmsHier(q.id);
const weekRij = q => regel({ wat: genreKop(q), bij: weekBij(q), waarde: kort(q, nu(), heleWeek(q.id), hierVan(q)), naar: attr('qb-week', q.id) });
/** Dezelfde week als je er een wilt overslaan: een schakelaar per week. */
const doorRij = q => `<label class="switch mini qbdoor"><span><b>${genreKop(q)}</b><small>${weekBij(q)}</small></span>
  <input type="checkbox" ${attr('qb-door', q.id)}${q.afgezegd ? '' : ' checked'}><span class="sw"></span></label>`;
function andereWeken(d, lijst) {
  if (!lijst.length) return '';
  const knop = `<button data-act="qbOverslaan" aria-pressed="${!!d.overslaan}">${tk(d.overslaan ? 'klaar' : 'overslaan')}</button>`;
  const kop = sectieKop(tk('andere'), knop);
  if (!d.overslaan) return kop + lijst.map(weekRij).join('');
  return `${kop}<p class="small qbtegen">${tk('overslaanUitleg')}</p>${lijst.map(doorRij).join('')}${foutVan(d, 'door')}`;
}
/** Wat er nog meer moet. De films en vragen staan al bij de week zelf, dus hier alleen wat na een quiz komt. */
const ookRij = taak => regel({
  wat: taakKop(taak, nu(), heleWeek(taak.q.id)).kop, bij: tk('ook', { genre: esc(genreOver(taak.q.genre)) }), naar: taakNaar(taak)
});

// ---------- het venster ----------
const schakelaar = (d, aan) => `<label class="switch mini qbdoor qbaan"><span><b>${tk('aan.titel')}</b><small>${tk(aan ? 'aan.aan' : 'aan.uit')}</small></span>
  <input type="checkbox" id="qb-aan"${aan ? ' checked' : ''}><span class="sw"></span></label>${foutVan(d, 'aan')}`;
/** Venster 'quizBeheer'. desc: {overslaan, oud, fout}. */
export function drawQuizBeheer(d) {
  const { beheer, fout } = stand(), kop = { titel: tk('titel') }; if (!beheer) return openScherm(kop, laadt(fout), { smal: true });
  const t = nu(), alle = weken(), q = weekVanNu(alle, t), moet = taken(alleenHier, filmsHier);
  // wordt er op dit moment gespeeld, dan gaat dat voor: de rest kan een paar minuten wachten
  const eerste = q && faseVan(q, t) === 'bezig' ? null : moet[0];
  const ook = moet.filter(x => x !== eerste && (x.wat === 'nakijken' || (x.q.uitslag && (x.q !== q || x.wat === 'antwoorden'))));
  const later = alle.filter(x => x !== q && t < x.sluitOp), eerder = alle.filter(x => t >= x.sluitOp).reverse();
  const leeg = !beheer.aan && !moet.length && !(q?.bezet > 0 && t < q.sluitOp);   // de quiz staat uit en er loopt niets meer: dan is aanzetten het enige
  const mislukt = fout ? misRegel(fout, 'qbLaad') : '';
  openScherm(kop, [
    mislukt, leeg ? kopDeel({ kop: tk('stand.uit'), zin: tk('aan.leeg') }) + schakelaar(d, false) : bovenaan(q, eerste),
    ...ook.map(ookRij),
    q ? weekDeel(q, beheer.minimum) : '', andereWeken(d, later),
    eerder.length ? uitklap('qbOud', tk('eerder'), d.oud) + (d.oud ? eerder.map(weekRij).join('') : '') : '',
    leeg ? '' : schakelaar(d, beheer.aan), tijdUitleg(t)
  ].join(''), { smal: true });
}
