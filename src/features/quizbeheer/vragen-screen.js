// De vijftien vragen van een week (venster qbVragen), en tekst plakken waar vragen van gemaakt worden (qbPlak). Alleen tekenen.
import { $ } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { lijstTekst } from '../../core/i18n/index.js';
import { button } from '../../ui/button.js';
import { svg } from '../../ui/icon.js';
import { sectieKop } from '../../ui/balk.js';
import { openScherm } from '../../ui/scherm.js';
import { VRAGEN } from '../quiz/klok.js';
import { LETTERS, fouten, lijstTips, tips, verdeling } from './keuring.js';
import { magKlaarzetten, takenVan } from './taken.js';
import { heleWeek, nu, stand, weekVan } from './logic.js';
import { plaatsVoor, plekken, schoon, standVan, werkStand } from './vragen.js';
import { filmsVan } from './films.js';
import { genreKop, taakKop, tk } from './woorden.js';
import { attr, foutRegel, foutVan, kopDeel, laadt, zekerKnop } from './delen.js';
import { bewaarFout, filmNaam, foutZin, tipZin } from './vraag-screen.js';
import { doorKnop } from './week-screen.js';

const regels = (lijst, klas) => lijst.map(z => `<small class="${klas}">${z}</small>`).join('');
const alineas = (lijst, klas) => lijst.map(z => `<p class="${klas}">${z}</p>`).join('');

// ---------- de lijst ----------
/** Eén vraag: de vraag, het goede antwoord, en wat er niet aan klopt. */
function rij(d, p, i) {
  const knop = (klas, html) => `<button class="qbrij ${klas}" ${attr('qb-vraag', d.id + '/' + i)}><span class="qbnr">${i + 1}</span>
    <span class="qbwat">${html}</span>${svg('chev', 2.2)}</button>`;
  if (standVan(p) === 'leeg') return knop('uit', tk('vragen.leeg'));
  const v = schoon(p.v), goed = v.antwoorden[v.goed - 1];
  return knop('qbna', `<b>${esc(v.vraag) || tk('vragen.zonder')}</b>${goed ? `<small>${esc(goed)}</small>` : ''}
    ${regels(fouten(v).map(foutZin), 'qbmis')}${regels(tips(v, filmsVan(d.id)).map(tipZin), 'qblet')}`);
}
/** Bewaren lukte niet, of er staan op een ander toestel ook andere vragen. */
function misKop(d, { fout, anders, mist }, los) {
  if (anders) {   // wat je niet kiest is weg, dus beide knoppen vragen het nog een keer
    const kies = (naam, act, label, variant) => zekerKnop(d, naam, { act, label: tk('vragen.' + label), zeker: tk('vragen.houdZeker'), variant });
    const knop = kies('zekerHoud', 'qbHoud', 'houd', 'pri') + kies('zekerNieuw', 'qbNieuwste', 'nieuw', '');
    return kopDeel({ kop: tk('vragen.anders'), zin: tk('vragen.andersUitleg'), knop });
  }
  if (fout === 'te-weinig') return kopDeel({ kop: tk('doe.vragen.nog', { n: mist }), zin: bewaarFout(fout) });   // opnieuw proberen helpt dan niet
  const zin = `${tk('vragen.opToestel', { n: los || 2 })} ${bewaarFout(fout)}`, knop = button({ label: tk('opnieuw'), act: 'qbBewaar', variant: 'pri' });
  return kopDeel({ kop: los ? tk('vragen.los', { n: los }) : tk('vragen.losNiet'), zin, knop });
}
/** Bovenaan: hoeveel er nog moeten, of dat alles er staat. Dat telt wat hier staat: het getal van de server loopt achter zolang er iets onderweg is. */
function kopVan(d, q, leeg) {
  const er = plekken(d.id), los = er.filter(p => standVan(p) === 'los').length, werk = werkStand(d.id), zo = { ...q, vragen: VRAGEN - werk.mist };
  const taak = takenVan(zo, nu()).find(t => ['vragen', 'door'].includes(t.wat));
  const nieuw = werk.gezien && werk.mist > 0; if (werk.anders || (werk.fout && !(nieuw && werk.fout === 'te-weinig'))) return misKop(d, werk, los);
  const zelf = leeg ? `<button class="btn" ${attr('qb-vraag', d.id + '/0')}>${tk('vragen.zelf')}</button>` : '';
  const knop = `<button class="btn${leeg ? ' pri' : ''}" ${attr('qb-plak', d.id)}>${tk(leeg ? 'plak.knop' : 'plak.meer')}</button>${zelf}`;
  if (nieuw) return kopDeel({ kop: tk('vragen.nieuweNog', { n: werk.mist }), zin: tk('vragen.nieuweUitleg'), knop });
  if (los) return kopDeel({ kop: tk('bewaren'), knop });
  if (taak) {   // zegde de server hem af omdat ze er niet stonden, dan gaat hij niet vanzelf weer door zodra ze er zijn
    const { kop, zin } = taakKop({ q: zo, ...taak }, nu()), door = taak.wat === 'door'; return kopDeel({ kop, zin, knop: (door ? doorKnop(d) : '') + knop }) + foutVan(d, 'door');
  }
  if (werk.mist) return kopDeel({ kop: tk('doe.vragen.nog', { n: werk.mist }), knop });
  const n = verdeling(er.filter(p => standVan(p) !== 'leeg').map(p => p.v));
  return kopDeel({ kop: tk('vragen.klaar'), zin: tk('vragen.verdeling', n), knop: speelKnop(d) + knop });
}

let speel = null;
/** Zelf spelen, zoals een speler de vragen ziet: quiz/spelen.js geeft hier zijn functie (alles.js). fn([{vraag, antwoorden, goed, filmId}]) opent het. */
export const zetProef = fn => { speel = fn };
export const proef = id => speel?.(plekken(id).filter(Boolean).map(p => schoon(p.v)));
const speelKnop = d => (speel ? `<button class="btn pri" ${attr('qb-speel', d.id)}>${tk('vragen.speel')}</button>` : '');

/** Venster 'qbVragen'. desc: {id, bezig, fout}. */
export function drawVragen(d) {
  const q = weekVan(d.id), kop = { titel: tk('rij.vragen'), onder: q ? genreKop(q) : '' };
  if (!q || !heleWeek(d.id)) return openScherm(kop, laadt(stand().mis.get(d.id)), { smal: true });
  if (!magKlaarzetten(q, nu())) return openScherm(kop, `<p class="nleeg">${tk('vraag.vast')}</p>`, { smal: true });
  const er = plekken(d.id), vol = er.map((p, i) => (standVan(p) === 'leeg' ? null : { nr: i + 1, ...schoon(p.v) })).filter(Boolean);
  const lijst = vol.length ? `<div class="qblijst">${er.map((p, i) => rij(d, p, i)).join('')}</div>` : '';
  openScherm(kop, kopVan(d, q, !vol.length) + alineas(lijstTips(vol).map(tipZin), 'qblet') + lijst, { smal: true });
}

// ---------- plakken ----------
/** Wat er aan een gelezen vraag niet klopt, in zinnen. mis = wat er bij het lezen al misging (plakken.js). */
const misVan = (v, mis) => [...mis.map(m => tk('gelezen.' + m.wat, { letter: m.letter, tekst: esc(m.tekst) })), ...fouten(v).map(foutZin)];
/** 'Vraag 7: antwoord C is 46 tekens, er passen er 40' */
const metNr = (v, zinnen) => `${tk('vraag.kop', { n: v.nr })}: ${lijstTekst(zinnen.map(z => z.charAt(0).toLowerCase() + z.slice(1)))}`;
/** Eén gelezen vraag, zoals hij bewaard wordt. zinnen = wat er niet aan klopt. */
function voorbeeld(v, films, zinnen) {
  const over = [v.film || v.filmId ? filmNaam(v) : '', v.niveau ? tk('niveau.' + v.niveau).toLowerCase() : ''].filter(Boolean).join(', ');
  const antwoord = (a, i) => `<li${v.goed === i + 1 ? ' class="goed"' : ''}><i>${LETTERS[i]}</i>${esc(a)}</li>`;
  return `<li><span class="qbnr">${v.nr}</span><div><b>${esc(v.vraag) || tk('vragen.zonder')}</b><ol class="qbantw">${v.antwoorden.map(antwoord).join('')}</ol>
    ${over ? `<small>${over}</small>` : ''}${regels(zinnen, 'qbmis')}${regels(tips(v, films).map(tipZin), 'qblet')}</div></li>`;
}
/** Waar je nog naar moet kijken voordat je ze bewaart: overgeslagen nummers, te veel vragen, en wat pas opvalt als je ze naast elkaar legt. */
const letOp = (g, plek) => [
  g.mist.length ? tk('plak.mist', { n: g.mist.length, nrs: lijstTekst(g.mist.map(String)) }) : '',
  plek.teVeel ? tk('plak.teVeel', { n: plek.teVeel, van: g.vragen[VRAGEN].nr, tot: g.vragen.at(-1).nr }) : '', plek.geenPlek ? tk('plak.geenPlek') : '', ...lijstTips(g.vragen).map(tipZin)
].filter(Boolean);
/** Regels waar niets van te maken was. */
const overDeel = over => (over.length ? `${sectieKop(tk('plak.over'))}<p class="small">${tk('plak.overUitleg')}</p>
  ${alineas(over.slice(0, 20).map(esc), 'qbover')}` : '');
/** Wat er van de tekst gemaakt is: eerst wat er niet klopt, met de knop, en daaronder elke vraag. */
export function gelezenHtml(d) {
  const g = d.gelezen; if (!g) return ''; if (!g.vragen.length) return `<p class="poort-fout" role="alert">${tk('plak.niets')}</p>`;
  const plek = plaatsVoor(d.id, g), n = plek.rij.length, vervangt = d.zekerPlak ? plek.vervangt.length : 0, films = filmsVan(d.id);
  const lijst = g.vragen.map(v => [v, misVan(v, g.mis.filter(m => m.nr === v.nr))]), kapot = lijst.filter(([, zinnen]) => zinnen.length);
  const zin = kapot.length ? tk('plak.kapot', { n: kapot.length }) : g.vragen.length === VRAGEN ? tk('plak.goed') : '';
  const label = d.bezig ? tk('bezig') : vervangt ? tk('plak.zeker', { n: vervangt }) : tk('plak.bewaar', { n });
  return `${kopDeel({ kop: tk('plak.gelezen', { n: g.vragen.length }), zin })}${alineas(kapot.map(([v, zinnen]) => metNr(v, zinnen)), 'qbmis')}
    ${alineas(letOp(g, plek), 'qblet')}${n ? `<div class="acts">${button({ label, act: 'qbNeemOver', variant: 'pri' })}</div>` : ''}
    <ol class="qbvb">${lijst.map(([v, zinnen]) => voorbeeld(v, films, zinnen)).join('')}</ol>${overDeel(g.over)}`;
}
export const zetGelezen = d => { const el = $('#qb-gelezen'); if (el) el.innerHTML = gelezenHtml(d) };
/** Venster 'qbPlak'. desc: {id, tekst, gelezen (plakken.js, met films erbij), dicht: het tekstvak is ingeklapt, bezig, fout}. */
export function drawPlak(d) {
  const q = weekVan(d.id), kop = { titel: tk('plak.knop'), onder: q ? genreKop(q) : '' };
  if (!q || !heleWeek(d.id)) return openScherm(kop, laadt(stand().mis.get(d.id)), { smal: true });
  if (!magKlaarzetten(q, nu())) return openScherm(kop, `<p class="nleeg">${tk('vraag.vast')}</p>`, { smal: true });
  const vak = `<p class="small">${tk('plak.uitleg')}</p><textarea class="field qbplak" id="qb-tekst" rows="${d.gelezen?.vragen.length ? 10 : 12}"
    aria-label="${tk('plak.vak')}" placeholder="${tk('plak.voorbeeld')}" autocapitalize="off" autocorrect="off" spellcheck="false">${esc(d.tekst || '')}</textarea>`;
  const open = `<div class="acts">${button({ label: tk('plak.tekst'), act: 'qbTekst' })}</div>`;
  openScherm(kop, `${d.dicht ? '' : vak}${foutRegel(d.fout)}<div id="qb-gelezen">${gelezenHtml(d)}</div>${d.dicht ? open : ''}`, { smal: true });
}
