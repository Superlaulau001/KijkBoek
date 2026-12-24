// De vijftien vragen van een week (venster qbVragen), en tekst plakken waar vragen van gemaakt worden (qbPlak). Alleen tekenen.
import { $ } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { lijstTekst } from '../../core/i18n/index.js';
import { button } from '../../ui/button.js';
import { sectieKop } from '../../ui/balk.js';
import { openScherm } from '../../ui/scherm.js';
import { VRAGEN } from '../quiz/klok.js';
import { LETTERS, fouten, lijstTips, tips, verdeling } from './keuring.js';
import { magKlaarzetten, takenVan } from './taken.js';
import { heleWeek, nu, stand, weekVan } from './logic.js';
import { plaatsVoor, plekken, schoon, standVan, werkStand } from './vragen.js';
import { filmsVan } from './films.js';
import { foutTekst, genreKop, taakKop, tk } from './woorden.js';
import { attr, foutRegel, kopDeel, laadt } from './delen.js';
import { filmNaam, foutZin, tipZin } from './vraag-screen.js';

const regels = (lijst, klas) => lijst.map(z => `<small class="${klas}">${z}</small>`).join('');

// ---------- de lijst ----------
function rij(d, p, i) {
  const s = standVan(p), v = p && schoon(p.v), mis = s === 'mis' ? fouten(v) : [], tip = s === 'leeg' ? [] : tips(v, filmsVan(d.id));
  const goed = s === 'leeg' ? '' : v.antwoorden[v.goed - 1];
  return `<button class="qbrij qbna${s === 'leeg' ? ' uit' : ''}" ${attr('qb-vraag', d.id + '/' + i)}><span class="qbnr">${i + 1}</span><span class="qbwat">${s === 'leeg' ? tk('vragen.leeg') : `<b>${esc(v.vraag) || tk('vragen.zonder')}</b>`}
    ${goed ? `<small>${esc(goed)}</small>` : ''}${regels(mis.map(foutZin), 'qbmis')}${regels(tip.map(tipZin), 'qblet')}</span></button>`;
}
/** Bovenaan: hoeveel er nog moeten, of dat alles er staat. */
function kopVan(d, q, leeg) {
  const taak = takenVan(q, nu()).find(t => t.wat === 'vragen'), er = plekken(d.id), n = verdeling(er.filter(p => standVan(p) !== 'leeg').map(p => p.v)), los = er.filter(p => standVan(p) === 'los').length;
  const plak = `<button class="btn${leeg ? ' pri' : ''}" ${attr('qb-plak', d.id)}>${tk(leeg ? 'plak.knop' : 'plak.meer')}</button>${leeg ? `<button class="btn" ${attr('qb-vraag', d.id + '/0')}>${tk('vragen.zelf')}</button>` : ''}`;
  if (los) return kopDeel({ kop: werkStand(d.id).fout ? tk('vragen.los', { n: los }) : tk('bewaren'), zin: werkStand(d.id).fout ? tk('vragen.opToestel') : '', knop: plak });
  if (taak) { const { kop, zin } = taakKop({ q, ...taak }, nu()); return kopDeel({ kop, zin, knop: plak }) }
  return kopDeel({ kop: tk('vragen.klaar'), zin: tk('vragen.verdeling', n), knop: speelKnop(d) + plak });
}
/** Op een ander toestel staan andere vragen: kiezen welke blijven. */
const anders = d => `<div class="notice"><p>${tk('vragen.anders')}</p>${foutRegel(d.fout)}<div class="acts">${button({ label: tk('vragen.houd'), act: 'qbHoud', variant: 'pri' })}
  ${button({ label: tk(d.zekerNieuw ? 'vragen.nieuwZeker' : 'vragen.nieuw'), act: 'qbNieuwste' })}</div></div>`;

let speel = null;
/** Plek voor het proefspelen: het speelscherm geeft hier een functie, dan komt de knop erbij. fn([{vraag, antwoorden, goed}]) opent het. */
export const zetProef = fn => { speel = fn };
export const proef = id => speel?.(plekken(id).filter(Boolean).map(p => schoon(p.v)));
const speelKnop = d => (speel ? `<button class="btn pri" ${attr('qb-speel', d.id)}>${tk('vragen.speel')}</button>` : '');

/** Venster 'qbVragen'. desc: {id, bezig, fout}. */
export function drawVragen(d) {
  const q = weekVan(d.id), kop = { titel: tk('rij.vragen'), onder: q ? genreKop(q) : '' };
  if (!q || !heleWeek(d.id)) return openScherm(kop, laadt(stand().mis.get(d.id)), { smal: true });
  if (!magKlaarzetten(q, nu())) return openScherm(kop, `<p class="nleeg">${tk('vraag.vast')}</p>`, { smal: true });
  const er = plekken(d.id), leeg = er.every(p => standVan(p) === 'leeg'), w = werkStand(d.id), over = lijstTips(er.flatMap((p, i) => (standVan(p) === 'leeg' ? [] : [{ nr: i + 1, ...schoon(p.v) }])));
  const mis = w.fout && w.fout !== 'anders' ? `${foutRegel(w.fout, f => (f === 'te-weinig' ? tk('vragen.laatsteUur') : foutTekst(f)))}${w.fout === 'te-weinig' ? '' : `<div class="acts">${button({ label: tk('opnieuw'), act: 'qbBewaar' })}</div>`}` : '';
  openScherm(kop, `${w.anders ? anders(d) : mis}${kopVan(d, q, leeg)}${over.map(f => `<p class="qblet">${tipZin(f)}</p>`).join('')}
    ${leeg ? '' : `<div class="qblijst">${er.map((p, i) => rij(d, p, i)).join('')}</div>`}`, { smal: true });
}

// ---------- plakken ----------
/** Wat er aan een gelezen vraag niet klopt, in zinnen. mis = wat er bij het lezen al misging (plakken.js). */
const misVan = (v, mis) => [...mis.map(m => tk('gelezen.' + m.wat, { letter: m.letter, tekst: esc(m.tekst) })), ...fouten(v).map(foutZin)];
/** 'Vraag 7: antwoord C is 46 tekens, er passen er 40' */
const metNr = (v, zinnen) => `${tk('vraag.kop', { n: v.nr })}: ${lijstTekst(zinnen.map(z => z.charAt(0).toLowerCase() + z.slice(1)))}`;
/** Eén gelezen vraag, zoals hij bewaard wordt. */
function voorbeeld(v, films, mis) {
  const f = misVan(v, mis), let_ = tips(v, films);
  const over = [v.film || v.filmId ? filmNaam(v) : '', v.niveau ? tk('niveau.' + v.niveau).toLowerCase() : ''].filter(Boolean).join(', ');
  return `<li><span class="qbnr">${v.nr}</span><div><b>${esc(v.vraag) || tk('vragen.zonder')}</b><ol class="qbantw">${v.antwoorden.map((a, i) => `<li${v.goed === i + 1 ? ' class="goed"' : ''}><i>${LETTERS[i]}</i>${esc(a)}</li>`).join('')}</ol>
    ${over ? `<small>${over}</small>` : ''}${regels(f, 'qbmis')}${regels(let_.map(tipZin), 'qblet')}</div></li>`;
}
/** Wat er van de tekst gemaakt is: eerst wat er niet klopt, met de knop, en daaronder elke vraag. */
export function gelezenHtml(d) {
  const g = d.gelezen, films = filmsVan(d.id); if (!g) return '';
  if (!g.vragen.length) return `<p class="poort-fout" role="alert">${tk('plak.niets')}</p>`;
  const plek = plaatsVoor(d.id, g), n = plek.rij.length, bij = g.vragen.map(v => g.mis.filter(m => m.nr === v.nr)), kapot = g.vragen.map((v, i) => [v, misVan(v, bij[i])]).filter(([, z]) => z.length);
  const let_ = [...(g.mist.length ? [tk('plak.mist', { n: g.mist.length, nrs: lijstTekst(g.mist.map(String)) })] : []), ...(plek.teVeel ? [tk('plak.teVeel', { n: plek.teVeel })] : []), ...(plek.geenPlek ? [tk('plak.geenPlek')] : []), ...lijstTips(g.vragen).map(tipZin)];
  const zeker = d.zekerPlak && plek.vervangt.length, knop = button({ label: d.bezig ? tk('bezig') : zeker ? tk('plak.zeker', { n: plek.vervangt.length }) : tk('plak.bewaar', { n }), act: 'qbNeemOver', variant: 'pri' });
  return `${kopDeel({ kop: tk('plak.gelezen', { n: g.vragen.length }), zin: kapot.length ? tk('plak.kapot', { n: kapot.length }) : g.vragen.length === VRAGEN ? tk('plak.goed') : '' })}${kapot.map(([v, z]) => `<p class="qbmis">${metNr(v, z)}</p>`).join('')}${let_.map(z => `<p class="qblet">${z}</p>`).join('')}
    ${n ? `<div class="acts">${knop}</div>` : ''}<ol class="qbvb">${g.vragen.map((v, i) => voorbeeld(v, films, bij[i])).join('')}</ol>
    ${g.over.length ? `${sectieKop(tk('plak.over'))}<p class="small">${tk('plak.overUitleg')}</p>${g.over.slice(0, 20).map(r => `<p class="qbover">${esc(r)}</p>`).join('')}` : ''}`;
}
export const zetGelezen = d => { const el = $('#qb-gelezen'); if (el) el.innerHTML = gelezenHtml(d) };
/** Venster 'qbPlak'. desc: {id, tekst, gelezen (plakken.js, met films erbij), dicht: het tekstvak is ingeklapt, bezig, fout}. */
export function drawPlak(d) {
  const q = weekVan(d.id), kop = { titel: tk('plak.knop'), onder: q ? genreKop(q) : '' }; if (!q || !heleWeek(d.id)) return openScherm(kop, laadt(stand().mis.get(d.id)), { smal: true });
  if (!magKlaarzetten(q, nu())) return openScherm(kop, `<p class="nleeg">${tk('vraag.vast')}</p>`, { smal: true });
  const vak = d.dicht ? '' : `<p class="small">${tk('plak.uitleg')}</p><textarea class="field qbplak" id="qb-tekst" rows="${d.gelezen?.vragen.length ? 10 : 12}" aria-label="${tk('plak.vak')}" placeholder="${tk('plak.voorbeeld')}" autocapitalize="off" autocorrect="off" spellcheck="false">${esc(d.tekst || '')}</textarea>`;
  openScherm(kop, `${vak}${foutRegel(d.fout)}<div id="qb-gelezen">${gelezenHtml(d)}</div>${d.dicht ? `<div class="acts">${button({ label: tk('plak.tekst'), act: 'qbTekst' })}</div>` : ''}`, { smal: true });
}
