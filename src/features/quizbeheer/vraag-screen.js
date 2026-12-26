// Eén vraag bewerken (venster qbVraag), en de zinnen die zeggen wat er aan een vraag niet klopt. Alleen tekenen.
import { $ } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { lijstTekst } from '../../core/i18n/index.js';
import { button } from '../../ui/button.js';
import { svg } from '../../ui/icon.js';
import { openScherm } from '../../ui/scherm.js';
import { VRAGEN } from '../quiz/klok.js';
import { LETTERS, MAX, NIVEAUS, bijTypen, lengte, net, tips } from './keuring.js';
import { magKlaarzetten } from './taken.js';
import { heleWeek, nu, stand, weekVan } from './logic.js';
import { isDaar, kanNog, plekken, schoon, standVan, vraagOp, werkStand } from './vragen.js';
import { filmsVan, titelVan } from './films.js';
import { foutTekst, genreKop, standKop, tk } from './woorden.js';
import { kopDeel, laadt, zekerKnop } from './delen.js';
import { laatGroeien } from './plek.js';

// ---------- in woorden ----------
/** Een film waar we nog geen titel van hebben, heet even 'deze film'. */
export const filmNaam = v => esc(v.film || (v.filmId ? titelVan(v.filmId) : '') || tk('deFilm'));
export const foutZin = f => tk('mis.' + f.wat, f.letters ? { n: f.letters.length, letters: lijstTekst(f.letters) } : f);
/** Waarom bewaren niet lukt. Deze twee fouten betekenen bij vragen iets anders dan bij de rest van de week. */
const EIGEN = ['te-weinig', 'anders'];
export const bewaarFout = fout => (EIGEN.includes(fout) ? tk('vragen.fout.' + fout) : foutTekst(fout));
export const tipZin = f => tk('tip.' + f.wat, { ...f, film: f.film || f.filmId ? filmNaam(f) : '' });
/** Aan de vragen valt nu niets te doen. Moet een afgezegde quiz eerst een nieuw moment krijgen, dan staat dat er: wat je klaarzette, blijft zo lang staan. */
export function vastDeel(q) {
  const { kop, zin } = standKop(q, nu()); if (!q.afgezegd) return `<p class="nleeg">${tk('vraag.vast')}</p>`; if (!kanNog(q)) return kopDeel({ kop, zin });
  const werk = plekken(q.id).some(p => standVan(p) !== 'leeg'), knop = button({ label: tk('terug.verzet'), variant: 'pri', attrs: { 'data-qb-tijd': q.id } });
  return kopDeel({ kop, zin: tk('terug.verzetUitleg') + (werk ? ' ' + tk('vragen.blijft') : ''), knop });
}
/** De bron van een vraag: een link als het er een is, en anders de tekst. */
export function bronLink(bron) {
  if (!bron) return ''; if (!/^https?:\/\/\S+$/i.test(bron)) return `<p class="small">${tk('vraag.bronIs', { bron: esc(bron) })}</p>`;
  return `<a class="linkbtn" href="${esc(bron)}" target="_blank" rel="noopener">${tk('vraag.open')}</a>`;
}

// ---------- wat eronder staat ----------
/** Een teller, pas als het krap wordt: 'nog 6', of '6 te veel'. */
const KRAP = { vraag: 15, antwoord: 5 };
function teller(tekst, soort) {
  const over = MAX[soort] - lengte(net(tekst)); if (over < 0) return { tekst: tk('teVeel', { n: -over }), mis: true };
  return { tekst: over <= KRAP[soort] ? tk('nog', { n: over }) : '', mis: false };
}
/** Onder welk veld een melding hoort. Wat er niet bij staat, gaat over de antwoorden. */
const HOORT_BIJ = { vraagLeeg: 'vraag', bronLang: 'bron', andereFilm: 'film' };
/** Dat een veld nog leeg is, zie je in het formulier zo. */
const LEEG = ['geenBron', 'geenFilm', 'geenNiveau'];
/** Wat er onder elk veld staat: eerst wat er niet klopt, dan waar je nog eens naar moet kijken. Een lege vraag is nog niet fout: dan staat er niets. */
function meldingen(d) {
  const uit = { vraag: '', antwoord: '', film: '', bron: '' }, v = schoon(vraagOp(d.id, d.i)); if (standVan(plekken(d.id)[d.i]) === 'leeg') return uit;
  const zet = (f, klas, zin) => { uit[HOORT_BIJ[f.wat] || 'antwoord'] += `<p class="${klas}">${zin(f)}</p>` };
  bijTypen(v).forEach(f => zet(f, 'qbmis', foutZin)); tips(v, filmsVan(d.id)).filter(f => !LEEG.includes(f.wat)).forEach(f => zet(f, 'qblet', tipZin));
  return uit;
}
/** Is het bewaard? Een vraag die niet klopt, blijft op dit toestel staan. Valt er te kiezen tussen hier en een ander toestel, dan gaat dat over de hele lijst.
 *  Zat je nog te typen toen de quiz begon, dan kan het niet meer. */
function bewaarStand(d) {
  const s = standVan(plekken(d.id)[d.i]), { fout: mis, anders } = werkStand(d.id); if (s === 'leeg') return '';
  if (s === 'mis') return tk('vraag.wacht'); if (anders) return bewaarFout('anders'); if (isDaar(d.id, d.i)) return tk('bewaard');
  const q = weekVan(d.id), fout = q && !magKlaarzetten(q, nu()) ? 'te-laat' : mis;
  if (!fout) return tk('bewaren'); return (EIGEN.includes(fout) ? '' : tk('vraag.nogNiet') + ' ') + bewaarFout(fout);
}
/** Na elke letter: alleen de tellers en de meldingen, want het veld waar je in typt blijft staan. d.plek = de vraag die er staat. */
export function zetMeldingen(d) {
  d.plek = plekken(d.id)[d.i];
  const v = vraagOp(d.id, d.i), zet = (id, html) => { const el = $('#' + id); if (el && el.innerHTML !== html) el.innerHTML = html };
  const tel = (id, tekst, soort) => {
    const el = $('#qb-n-' + id), t = teller(tekst, soort); if (el) { el.textContent = t.tekst; el.classList.toggle('mis', t.mis) }
  };
  tel('vraag', v.vraag, 'vraag'); v.antwoorden.forEach((a, i) => tel('a' + i, a, 'antwoord'));
  for (const [k, html] of Object.entries(meldingen(d))) zet('qb-m-' + k, html);
  zet('qb-staat', bewaarStand(d)); zet('qb-open', bronLink(net(v.bron)));
}

// ---------- het venster ----------
const telVak = (id, tekst, soort) => { const t = teller(tekst, soort); return `<span class="qbtel${t.mis ? ' mis' : ''}" id="qb-n-${id}">${t.tekst}</span>` };
/** Een antwoord, met links zijn letter: tik erop, en dit is het goede. Het veld groeit mee, zodat je een lang antwoord helemaal ziet. */
function antwoordVeld(v, i) {
  const goed = v.goed === i + 1, letter = LETTERS[i], tekst = v.antwoorden[i];
  return `<div class="qbant"><button class="qbletter${goed ? ' on' : ''}" data-qb-goed="${i + 1}" aria-pressed="${goed}"
      aria-label="${tk('vraag.goedIs', { letter })}">${goed ? svg('check', 3) : letter}</button>
    <div class="qbinvul"><textarea class="field" id="qb-a${i}" data-veld="a${i}" data-groei rows="1" aria-label="${tk('vraag.antwoord', { letter })}"
      aria-describedby="qb-n-a${i}" autocomplete="off" enterkeyhint="${i < 3 ? 'next' : 'done'}">${esc(tekst)}</textarea>
      ${telVak('a' + i, tekst, 'antwoord')}</div></div>`;
}
/** De films van deze week. Hoort de vraag bij een andere film, dan staat die er ook bij, zodat je ziet wat er nu gekozen is. */
function filmVeld(d, v) {
  const films = filmsVan(d.id), vreemd = v.filmId ? !films.includes(v.filmId) : !!v.film;
  const opties = (vreemd ? `<option value="anders" selected>${filmNaam(v)}</option>` : '')
    + films.map(id => `<option value="${id}"${id === v.filmId ? ' selected' : ''}>${esc(titelVan(id) || tk('deFilm'))}</option>`).join('');
  return `<label class="lab" for="qb-film">${tk('vraag.film')}</label><span class="qbkies breed"><select class="field" id="qb-film">
    <option value="">${tk('vraag.geenFilm')}</option>${opties}</select>${svg('down', 2)}</span>`;
}
const niveauKnop = v => n => `<button data-qb-niveau="${n}" class="${v.niveau === n ? 'on' : ''}" aria-pressed="${v.niveau === n}">${tk('niveau.' + n)}</button>`;
/** Naar de vraag ervoor of erna. */
const wijs = (naar, label) => `<button class="btn" data-qb-naar="${naar}"${naar < 0 || naar >= VRAGEN ? ' aria-disabled="true"' : ''}>${label}</button>`;
/** Venster 'qbVraag'. desc: {id: de week, i: de plek (0–14), bezig, fout}. */
export function drawVraag(d) {
  const q = weekVan(d.id), kop = { titel: tk('vraag.kop', { n: d.i + 1 }), onder: q ? genreKop(q) : '' };
  if (!q || !heleWeek(d.id)) return openScherm(kop, laadt(stand().mis.get(d.id)), { smal: true });
  if (!magKlaarzetten(q, nu())) return openScherm(kop, vastDeel(q), { smal: true });
  d.plek = plekken(d.id)[d.i]; const v = vraagOp(d.id, d.i), leeg = standVan(d.plek) === 'leeg', m = meldingen(d), onder = naam => `<div id="qb-m-${naam}">${m[naam]}</div>`;
  const weg = leeg ? '' : zekerKnop(d, 'zekerWeg', { act: 'qbVraagWeg', label: tk('vraag.weg'), zeker: tk('vraag.wegZeker'), variant: 'ghost' });
  openScherm(kop, `<div class="qbform"><label class="lab" for="qb-vraag">${tk('vraag.vraag')}${telVak('vraag', v.vraag, 'vraag')}</label>
    <textarea class="field" id="qb-vraag" data-veld="vraag" data-groei rows="2" enterkeyhint="next">${esc(v.vraag)}</textarea>${onder('vraag')}
    <div role="group" aria-labelledby="qb-antw"><p class="lab" id="qb-antw">${tk('vraag.antwoorden')}</p>${v.antwoorden.map((_, i) => antwoordVeld(v, i)).join('')}
      <p class="small">${tk('vraag.tik')}</p></div>${onder('antwoord')}
    ${filmVeld(d, v)}${onder('film')}
    <p class="lab" id="qb-niv">${tk('vraag.niveau')}</p>
    <div class="seg qbniveau" role="group" aria-labelledby="qb-niv">${Object.keys(NIVEAUS).map(niveauKnop(v)).join('')}</div>
    <label class="lab" for="qb-bron">${tk('vraag.bron')}</label>
    <input class="field" id="qb-bron" data-veld="bron" value="${esc(v.bron)}" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false"
      autocomplete="off" enterkeyhint="done">${onder('bron')}<div id="qb-open">${bronLink(net(v.bron))}</div></div>
    <p class="small qbstaat" id="qb-staat" role="status">${bewaarStand(d)}</p>
    <div class="qbnaast">${wijs(d.i - 1, tk('vraag.vorige'))}${wijs(d.i + 1, tk('vraag.volgende'))}</div><div class="acts">${weg}</div>`, { smal: true });
  laatGroeien();
}
