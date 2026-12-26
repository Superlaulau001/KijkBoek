// De vijftien vragen van een week (venster qbVragen), en tekst plakken waar vragen van gemaakt worden (qbPlak). Alleen tekenen.
import { $ } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { lijstTekst } from '../../core/i18n/index.js';
import { button } from '../../ui/button.js';
import { svg } from '../../ui/icon.js';
import { sectieKop } from '../../ui/balk.js';
import { openScherm } from '../../ui/scherm.js';
import { VRAGEN } from '../quiz/klok.js';
import { LETTERS, fouten, legeVraag, lijstTips, tips, verdeling } from './keuring.js';
import { magKlaarzetten, takenVan } from './taken.js';
import { heleWeek, nu, stand, weekVan } from './logic.js';
import { alleenHier, keusNu, plaatsVoor, plekken, schoon, standVan, verschil, voorSpelers, vraagLijst, werkStand } from './vragen.js';
import { filmsVan } from './films.js';
import { genreKop, hierTekst, taakKop, tk } from './woorden.js';
import { attr, foutRegel, foutVan, kopDeel, laadt, zekerKnop, zolang } from './delen.js';
import { bewaarFout, filmNaam, foutZin, tipZin, vastDeel } from './vraag-screen.js';
import { doorKnop } from './week-screen.js';

const regels = (lijst, klas) => lijst.map(z => `<small class="${klas}">${z}</small>`).join('');
const alineas = (lijst, klas) => lijst.map(z => `<p class="${klas}">${z}</p>`).join('');

// ---------- de lijst ----------
const goedVan = v => esc(v.antwoorden[v.goed - 1] || '');
/** Eén vraag: de vraag, het goede antwoord, en wat er niet aan klopt. onder = wat er in plaats daarvan onder komt. */
function rij(d, p, i, onder = null) {
  const knop = (klas, html) => `<button class="qbrij ${klas}" ${attr('qb-vraag', d.id + '/' + i)}><span class="qbnr">${i + 1}</span>
    <span class="qbwat">${html}</span>${svg('chev', 2.2)}</button>`;
  if (standVan(p) === 'leeg') return onder === null ? knop('uit', tk('vragen.leeg')) : knop('qbna', tk('vragen.leeg') + onder);
  const v = schoon(p.v), goed = goedVan(v), mis = () => regels(fouten(v).map(foutZin), 'qbmis') + regels(tips(v, filmsVan(d.id)).map(tipZin), 'qblet');
  return knop('qbna', `<b>${esc(v.vraag) || tk('vragen.zonder')}</b>${goed ? `<small>${goed}</small>` : ''}${onder ?? mis()}`);
}
/** Wat er op het andere toestel staat: een heel andere vraag, of alleen wat eraan verschilt. hier en daar zijn vragen; daar kan null zijn. */
function daarHtml(hier, daar) {
  if (!daar) return regels([tk('vragen.daarLeeg')], 'qblet');
  if (daar.vraag !== hier.vraag) return regels([tk('vragen.daar', { tekst: esc(daar.vraag) })], 'qblet') + `<small>${goedVan(daar)}</small>`;
  const niveau = tk(daar.niveau ? 'niveau.' + daar.niveau : 'vragen.geen.niveau').toLowerCase();
  const uit = [
    ...daar.antwoorden.map((a, i) => a !== hier.antwoorden[i] && `${LETTERS[i]}: ${esc(a)}`),
    daar.goed !== hier.goed && tk('vraag.goedIs', { letter: LETTERS[daar.goed - 1] }),
    daar.filmId !== hier.filmId && (daar.filmId ? filmNaam(daar) : tk('vragen.geen.film')), daar.niveau !== hier.niveau && niveau,
    daar.bron !== hier.bron && (esc(daar.bron) || tk('vragen.geen.bron'))
  ];
  return regels([tk('vragen.daar', { tekst: uit.filter(Boolean).join(', ') })], 'qblet');
}
/** Op een ander toestel zijn ze ook veranderd. Alleen de vragen die verschillen, met eronder hoe ze daar zijn. Wat je niet kiest is weg, dus beide knoppen
 *  vragen het nog een keer. */
function kiesDeel(d, er) {
  const anders = [...verschil(d.id)].sort(([a], [b]) => a - b), n = anders.length || VRAGEN; zolang(d, keusNu(d.id), 'zekerHoud', 'zekerNieuw');
  const kies = (naam, act, label, variant) => zekerKnop(d, naam, { act, label: tk('vragen.' + label), zeker: tk('vragen.houdZeker'), variant });
  const knop = kies('zekerHoud', 'qbHoud', 'houd', 'pri') + kies('zekerNieuw', 'qbNieuwste', 'nieuw', '');
  const lijst = anders.map(([i, daar]) => rij(d, er[i], i, daarHtml(er[i] ? schoon(er[i].v) : legeVraag(), daar))).join('');
  return kopDeel({ kop: tk('vragen.anders', { n }), zin: tk('vragen.andersUitleg', { n }), knop }) + `<div class="qblijst">${lijst}</div>`;
}
/** Bewaren lukte niet. meer = de knop om te plakken: zo zet je er nog vragen bij. oud = op de server staan er al vijftien. */
function misKop({ fout, mist }, los, meer, hier, oud) {
  if (fout === 'te-weinig') {   // opnieuw proberen helpt dan niet
    return kopDeel({ kop: tk('doe.vragen.nog', { n: mist }), zin: hierTekst(hier) + (oud ? ' ' + tk('doe.hier.onder') : ''), knop: meer });
  }
  const zin = `${tk('vragen.opToestel', { n: los || 1 })} ${bewaarFout(fout)}`, knop = button({ label: tk('opnieuw'), act: 'qbBewaar', variant: 'pri' });
  return kopDeel({ kop: los ? tk('vragen.los', { n: los }) : tk('vragen.losNiet'), zin, knop });
}
/** Bovenaan: hoeveel er nog moeten, wat er niet klopt, of dat alles er staat. Dat telt wat hier staat: het getal van de server loopt achter zolang er iets
 *  onderweg is. */
function kopVan(d, q, leeg) {
  const er = plekken(d.id), los = er.filter(p => standVan(p) === 'los').length, werk = werkStand(d.id), zo = { ...q, vragen: VRAGEN - werk.mist };
  const hier = alleenHier(d.id), mis = hier?.wat === 'mis' ? hier : null, taak = takenVan(zo, nu(), null, mis).find(t => ['vragen', 'door'].includes(t.wat));
  const nieuw = werk.gezien && werk.mist > 0;
  const zelf = leeg ? `<button class="btn" ${attr('qb-vraag', d.id + '/0')}>${tk('vragen.zelf')}</button>` : '';
  const knop = `<button class="btn${leeg ? ' pri' : ''}" ${attr('qb-plak', d.id)}>${tk(leeg ? 'plak.knop' : 'plak.meer')}</button>${zelf}`;
  if (werk.fout && !(nieuw && werk.fout === 'te-weinig')) return misKop(werk, los, knop, hier, q.vragen >= VRAGEN);
  if (nieuw) return kopDeel({ kop: tk('vragen.nieuweNog', { n: werk.mist }), zin: tk('vragen.nieuweUitleg'), knop });
  if (los) return kopDeel({ kop: tk('bewaren'), knop });
  if (taak) {   // zegde de server hem af omdat ze er niet stonden, dan gaat hij niet vanzelf weer door zodra ze er zijn
    const { kop, zin } = taakKop({ q: zo, ...taak }, nu()), door = taak.wat === 'door' ? doorKnop(d) : '';
    return kopDeel({ kop, zin, knop: door + knop }) + foutVan(d, 'door');
  }
  if (werk.mist) return kopDeel({ kop: tk('doe.vragen.nog', { n: werk.mist }), zin: hierTekst(mis), knop });
  const { kop, zin } = mis ? taakKop({ q, wat: 'hier', voor: q.startOp, hier: mis }, nu())
    : { kop: tk(hier ? 'bewaren' : 'vragen.klaar'), zin: tk('vragen.verdeling', verdeling(vraagLijst(d.id))) };
  return kopDeel({ kop, zin, knop: speelKnop(d) + knop });
}

let speel = null;
/** Zelf spelen, met precies de vragen die de spelers krijgen: quiz/spelen.js geeft hier zijn functie (alles.js). fn([{vraag, antwoorden, goed, filmId}]) opent
 *  het. */
export const zetProef = fn => { speel = fn };
export const proef = id => speel?.(voorSpelers(id));
const speelKnop = d => (speel ? `<button class="btn pri" ${attr('qb-speel', d.id)}>${tk('vragen.speel')}</button>` : '');

/** Venster 'qbVragen'. desc: {id, bezig, fout}. */
export function drawVragen(d) {
  const q = weekVan(d.id), kop = { titel: tk('rij.vragen'), onder: q ? genreKop(q) : '' };
  if (!q || !heleWeek(d.id)) return openScherm(kop, laadt(stand().mis.get(d.id)), { smal: true });
  if (!magKlaarzetten(q, nu())) return openScherm(kop, vastDeel(q), { smal: true });
  const er = plekken(d.id); if (werkStand(d.id).anders) return openScherm(kop, kiesDeel(d, er), { smal: true });
  const vol = vraagLijst(d.id);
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
  plek.teVeel ? tk('plak.teVeel', { n: plek.teVeel, van: g.vragen[VRAGEN].nr, tot: g.vragen.at(-1).nr }) : '',
  plek.geenPlek ? tk('plak.geenPlek') : '', ...lijstTips(g.vragen).map(tipZin)
].filter(Boolean);
/** Regels waar niets van te maken was. */
const overDeel = over => (over.length ? `${sectieKop(tk('plak.over'))}<p class="small">${tk('plak.overUitleg')}</p>
  ${alineas(over.slice(0, 20).map(esc), 'qbover')}` : '');
/** Zolang er nog niets te lezen is: de opdracht waarmee je ze laat maken. Lukt kopiëren niet, dan staat hij er om zelf te selecteren (d.opdracht). */
const opdrachtDeel = d => `<p class="small">${tk('plak.uitleg')}</p><div class="acts">${button({ label: tk('plak.opdracht'), act: 'qbOpdracht' })}</div>${d.opdracht
  ? `<textarea class="field qbplak" readonly rows="10" aria-label="${tk('plak.opdrachtVak')}">${esc(d.opdracht)}</textarea>` : ''}`;
/** Wat er van de tekst gemaakt is: eerst wat er niet klopt, met de knop, en daaronder elke vraag. */
export function gelezenHtml(d) {
  const g = d.gelezen; if (!g?.vragen.length) return (g ? `<p class="poort-fout" role="alert">${tk('plak.niets')}</p>` : '') + opdrachtDeel(d);
  const plek = plaatsVoor(d.id, g), n = plek.rij.length, vervangt = d.zekerPlak === String(plek.vervangt) ? plek.vervangt.length : 0, films = filmsVan(d.id);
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
  const q = weekVan(d.id), leeg = plekken(d.id).every(p => standVan(p) === 'leeg');
  const kop = { titel: tk(leeg ? 'plak.knop' : 'plak.meer'), onder: q ? genreKop(q) : '' };
  if (!q || !heleWeek(d.id)) return openScherm(kop, laadt(stand().mis.get(d.id)), { smal: true });
  if (!magKlaarzetten(q, nu())) return openScherm(kop, vastDeel(q), { smal: true });
  const vak = `<textarea class="field qbplak" id="qb-tekst" rows="${d.gelezen?.vragen.length ? 10 : 12}"
    aria-label="${tk('plak.vak')}" placeholder="${tk('plak.voorbeeld')}" autocapitalize="off" autocorrect="off" spellcheck="false">${esc(d.tekst || '')}</textarea>`;
  const open = `<div class="acts">${button({ label: tk('plak.tekst'), act: 'qbTekst' })}</div>`;
  openScherm(kop, `${d.dicht ? '' : vak}${foutRegel(d.fout)}<div id="qb-gelezen">${gelezenHtml(d)}</div>${d.dicht ? open : ''}`, { smal: true });
}
