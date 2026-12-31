// Samen: jij en een vriend naast elkaar (het venster 'vriend'). Alleen tekenen; rekenen: samen-logic.js. desc: {naam: id, rij: [id]}
import { esc, fmtR } from '../../core/format.js';
import { $ } from '../../core/dom.js';
import { openSheet } from '../../core/sheets.js';
import { t, fmtDatum } from '../../core/i18n/index.js';
import { avatar, persoonKleur } from '../../ui/avatar.js';
import { affiche } from '../../ui/affiche.js';
import { kopBalk, sectieKop } from '../../ui/balk.js';
import { button } from '../../ui/button.js';
import { svg } from '../../ui/icon.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { bigPoster } from '../film/parts.js';
import { bron } from './bron.js';
import { WEG } from './echt-vormen.js';
import { ikPersoon, JIJ } from './ik.js';
import { opLijn } from './samen-logic.js';
import { samenStand } from './samen-data.js';
import { cirkelsHtml, legeCirkels } from './cirkels-screen.js';
import { titelBij } from './alles-screen.js';
import { standHtml, laadFout } from './stand.js';

const tk = (k, v) => t('vrienden.sam.' + k, v);
const maand = d => fmtDatum(new Date(d), { month: 'short', year: 'numeric' });   // kort: 'vrienden sinds november 2026' past niet naast de twee gezichten
const p1 = x => Math.round(x * 10) / 10 + '%';

function kop(p, sinds) {
  const ik = ikPersoon(), naam = esc(p.naam);
  if (p.id === WEG) return kopBalk({ titel: naam });
  return kopBalk({ teken: `<span class="stwee">${avatar(ik.naam, JIJ, { jij: true })}${avatar(p.naam, p.id)}</span>`, titel: tk('titel', { naam }), onder: sinds ? esc(tk('sinds', { w: maand(sinds) })) : '',
    rechts: { attr: `data-persoon-menu="${esc(p.id)}"`, label: esc(tk('menu', { naam: p.naam })) } });
}
/** Al je vrienden naast elkaar. De eerste keer staat de gekozene vooraan; daarna blijft de volgorde staan. */
function wieHtml(d) {
  const lijst = bron().vrienden().lijst; if (lijst.length < 2) return '';
  d.rij ??= [d.naam, ...lijst.map(p => p.id).filter(id => id !== d.naam)];
  const wie = d.rij.map(id => lijst.find(p => p.id === id)).filter(Boolean);
  return `<div class="hscroll swie" role="tablist" aria-label="${tk('wie')}">${wie.map(p => `<button role="tab" aria-selected="${p.id === d.naam}" data-samen-met="${esc(p.id)}"><span>${avatar(p.naam, p.id, { maat: 46 })}</span>${esc(p.naam)}</button>`).join('')}</div>`;
}
/** Een film met jullie cijfers op één lijn van 0,5 tot 5 sterren. samen = de twee stippen vallen op elkaar. */
function lijnRij(x, p, samen) {
  const titel = titelBij(x), a = opLijn(x.jij), b = opLijn(x.ander), laag = Math.min(a, b), hoog = Math.max(a, b), jijLaag = x.jij < x.ander;
  const cijfer = (r, plek, jij, kant = '') => `<b class="${jij ? 'jij' : ''}${kant}" style="left:${p1(plek)}">${fmtR(r)}</b>`;
  const stip = samen ? `<i class="stip twee${jijLaag ? ' om' : ''}" style="left:${p1((a + b) / 2)}"></i>` : `<i class="stip jij" style="left:${p1(a)}"></i><i class="stip" style="left:${p1(b)}"></i>`;
  const gelijk = a === b ? ' gelijk' : '';
  const cijfers = samen ? cijfer(x.jij, a, true, (jijLaag ? ' links' : ' rechts') + gelijk) + cijfer(x.ander, b, false, (jijLaag ? ' rechts' : ' links') + gelijk) : cijfer(x.jij, a, true) + cijfer(x.ander, b, false);
  return `<li><button data-open="${x.id}">${bigPoster(x.id, titel, 'w154')}<span class="vo">${esc(titel)}</span></button><div class="slijn" role="img" aria-label="${esc(tk('paar', { t: titel, a: fmtR(x.jij), b: fmtR(x.ander), naam: p.naam }))}"><i class="tussen" style="left:${p1(laag)};width:${p1(hoog - laag)}"></i>${stip}${cijfers}</div></li>`;
}
const lijnen = (kopTekst, rijen, p, samen) => (rijen.length ? `${sectieKop(kopTekst)}<ul class="slijnen" style="--c:${persoonKleur(p)}">${rijen.map(x => lijnRij(x, p, samen)).join('')}</ul>` : '');
const film = (id, r) => { const titel = titelBij({ id }); return `<button data-open="${id}">${affiche(bigPoster(id, titel), r, true)}<span class="vo">${esc(titel)}</span></button>` };
/** Wat je kunt doen met iemand die (nog) geen vriend is. */
function relatieHtml(p) {
  if (p.vriend || p.id === WEG) return '';
  const knop = (label, attr, variant) => button({ label: t('vrienden.echt.' + label), variant, attrs: { ['data-' + attr]: p.id } });
  return `<div class="srelatie">${p.status === 'binnen' ? knop('accepteren', 'vr-ja', 'pri') + knop('weigeren', 'vr-nee') : p.status === 'verstuurd' ? `<p>${t('vrienden.echt.status.verstuurd')}</p>` + knop('intrekken', 'vr-in') : knop('wordVrienden', 'vr-vraag', 'pri')}</div>`;
}
/** Er is (nog) niets te vergelijken: aan het laden, prive, weg of een fout. */
function zonderFilms(s, p) {
  if (!p) return `<p class="vstand">${t('vrienden.echt.pv.weg')}</p>`;
  if (s.stand === 'weg') return bron().voorbeeld ? relatieHtml(p) + `<p class="vstand">${esc(tk('geenVriend', { naam: p.naam }))}</p>` : `<p class="vstand">${t('vrienden.echt.pv.weg')}</p>`;
  if (s.stand === 'laden') return `${legeCirkels}<p class="vo" role="status">${t('ui.laden')}</p>`;
  return s.stand === 'prive' ? relatieHtml(p) + `<p class="vstand">${esc(tk('prive', { naam: p.naam }))}</p>` : standHtml(s, laadFout, 'samenOpnieuw');
}
const bioHtml = s => (s.bio ? `<p class="sbio">${esc(maskeer(s.bio))}</p>` : '');
/** Zijn lijsten kwamen niet mee: dat zeggen we, anders lijkt het of hij er geen heeft. */
const lijstenMis = stand => `<button data-act="samenOpnieuw"><span>${tk('lijstenMis')}</span><small>${t(stand === 'laadt' ? 'ui.laden' : 'vrienden.echt.opnieuw')}</small></button>`;
const alleRij = (soort, n, id) => (n ? `<button data-alles="${soort}|${esc(id)}"><span>${tk(soort)}</span><small>${n}</small>${svg('chev', 2.2)}</button>` : '');

export function drawSamen(d) {
  bron().laadSamen?.(d.naam);
  const s = samenStand(d.naam), p = s.persoon;
  if (s.stand !== 'ok') return openSheet(`${p ? kop(p, s.sinds) : kopBalk({ titel: '' })}${bioHtml(s)}${zonderFilms(s, p)}`, { kaal: true, tabs: true, smal: true });
  const { som } = s, naam = p.naam, x = $('.swie')?.scrollLeft || 0;
  const alles = alleRij('films', s.ander.length, p.id) + alleRij('reviews', s.reviews.length, p.id) + (s.lijstenStand ? lijstenMis(s.lijstenStand) : alleRij('lijsten', s.lijsten.length, p.id));
  openSheet(`${kop(p, s.sinds)}${bioHtml(s)}${relatieHtml(p)}${cirkelsHtml(som, p)}${p.vriend ? wieHtml(d) : ''}
    ${lijnen(tk('botsen'), som.botsen, p, false)}${lijnen(tk('eens'), som.eens, p, true)}
    ${p.vriend && som.kijken.length ? `${sectieKop(tk('kijken'), `<span>${tk('kijkenBij')}</span>`)}<div class="skijk">${som.kijken.map(id => film(id)).join('')}</div>
      ${bron().kan().chat ? `<button class="btn pri svraag" data-act="samenVraag">${svg('quote', 2.1)}<span>${esc(tk('vraag', { naam }))}</span></button>` : ''}` : ''}
    ${som.raadt.length ? `${sectieKop(esc(tk('raadt', { naam })))}<div class="hscroll sraadt">${som.raadt.map(f => film(f.id, f.r)).join('')}</div>` : ''}
    ${alles ? `${sectieKop(esc(tk('alles', { naam })))}<div class="salles">${alles}</div>` : ''}`, { kaal: true, tabs: true, smal: true });
  const rij = $('.swie'); if (rij) rij.scrollLeft = x;
}
