// Een vel met negen postzegels. Welke films erop staan en hoe ze erbij staan komt uit vellen.js.
import { esc, fmtR } from '../../core/format.js';
import { zetHtml } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { pimg } from '../film/parts.js';
import { OP_VEL } from './kies.js';

/** Het poststempel met jouw cijfer, of met een vinkje als je de film zag zonder cijfer te geven. */
export const stempel = r => `<span class="stempel" aria-hidden="true"><svg viewBox="0 0 100 100"><path d="M88 26q12-9 24 0t24 0M94 42q12-9 24 0t24 0M94 58q12-9 24 0t24 0M88 74q12-9 24 0t24 0"/><circle cx="50" cy="50" r="47"/><circle class="ring" cx="50" cy="50" r="40"/></svg><b>${r ? fmtR(r) : svg('check', 2.6)}</b></span>`;
const LETTERS = [['ijlïI ', .26], ['’\'.,', .3], ['ftr()', .37], ['-1', .44], ['aáäåcçeéëksvxyzEFJL', .54], ['ABKPRSVXYZ023456789', .62], ['CDGHNOQU', .69], ['mwM', .83], ['W', .9]];
/** Ongeveer hoe breed een tekst is, in keer de lettergrootte (SF Pro, halfvet). Genoeg om te weten of iets past. */
export const breedte = s => [...s].reduce((n, l) => n + (LETTERS.find(g => g[0].includes(l))?.[1] || .57), 0);
/** Land en jaar onder de poster. Het land kan (nog) ontbreken; het jaar staat altijd rechts. --b: een lang land (Denemarken) krijgt
 *  net iets kleinere letters, zodat het naast het jaar past (style.css). */
export const onderschrift = x => `<span class="zo" style="--b:${breedte(x.land + x.y).toFixed(1)}"><span>${esc(x.land)}</span><span>${esc(x.y)}</span></span>`;
/** Voor VoiceOver: titel, land en jaar, en hoe de zegel erbij staat. */
export const zegelNaam = x => [x.t, [x.land, x.y].filter(Boolean).join(' ')].filter(Boolean).join(', ')
  + (x.stand === 'weg' ? t('start.opKijklijst') : x.r ? t('start.jouwCijfer', { c: fmtR(x.r) }) : x.stand === 'gezien' ? t('start.alGezien') : '');

/** Het vel zonder zegels (die zet zetZegels erin). kop = html bovenaan, voet = html onderaan. */
export const velHtml = (naam, kop, voet) => `<section class="vel" aria-label="${naam}"><div class="velkop">${kop}</div><div class="velvak"><div class="velrij"></div></div><div class="velvoet">${voet}</div></section>`;

const kaal = x => `<button class="zg" data-zegel="${x.id}"><span class="po">${pimg(x.p, 'w342')}</span><span class="zi"></span></button>`;
const plek = '<span class="zg skelet"><span class="po"></span><span class="zi"><span class="zo"></span></span></span>';
const inhoud = x => onderschrift(x) + (x.stand === 'gezien' ? stempel(x.r) : x.stand === 'weg' ? `<span class="zgat">${svg('kijk', 1.9)}<span>${esc(x.t)}</span></span>` : '');
/**
 * De zegels in een vel zetten, of bijwerken wat er al staat. Alleen wat verandert wordt vervangen en een poster blijft altijd
 * staan: zo knippert het vel niet als het land binnenkomt of als je een cijfer geeft.
 */
export function zetZegels(vak, { films, laadt }) {
  films.forEach((x, i) => {
    if (vak.children[i]?.dataset.zegel !== String(x.id)) { if (vak.children[i]) vak.children[i].outerHTML = kaal(x); else vak.insertAdjacentHTML('beforeend', kaal(x)) }
    const z = vak.children[i];
    z.className = 'zg ' + x.stand; z.setAttribute('aria-label', zegelNaam(x)); zetHtml(z.lastElementChild, inhoud(x));
  });
  const n = laadt ? OP_VEL : films.length;
  while (vak.children.length > n) vak.lastElementChild.remove();
  for (let i = films.length; i < n; i++) if (!vak.children[i]) vak.insertAdjacentHTML('beforeend', plek); else if (vak.children[i].dataset.zegel) vak.children[i].outerHTML = plek;
}
