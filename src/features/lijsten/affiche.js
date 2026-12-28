// Het affiche van een lijst: een beeld uit een van de films, een kleur en de naam in grote letters. Zo staan je lijsten op Profiel, bovenaan een
// geopende lijst en in het venster 'In welke lijst?', en die van je vrienden in Activiteiten, in een groep en bij 'Lijsten van …'. Wat erop komt rekent affiche-logic.js uit; ontwerp en foto's: docs/ontwerp/lijsten/README.md.
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { vensterHtml } from '../../core/venster.js';
import { svg } from '../../ui/icon.js';
import { pimg } from '../film/parts.js';
import { naamStijl } from './affiche-logic.js';
import { affichesVan, afficheKijklijst } from './logic.js';

/** Het beeld alleen: een breed beeld, of een waaier van affiches. '' = er is niets; dan is alles kleur. */
export const beeldHtml = ({ breed, waaier, laadt }, maat = 'w780') => (breed || laadt ? `<span class="afbeeld">${breed ? pimg(breed.b, maat) : ''}</span>`
  : waaier ? `<span class="afwaaier">${waaier.map(x => `<span class="po">${pimg(x.p, 'w342')}</span>`).join('')}</span>` : '');
/** De kleur en de grootte van de naam, als inline opmaak. soort = 'affiche', 'kop' of 'breed' (affiche-logic.js). */
export const afficheStijl = (a, soort) => `--laf:var(--lijst-${a.kleur});${naamStijl(a.naam, soort)}`;
const hoeveel = a => t('lijsten.aantal', { n: a.aantal });
const tekstHtml = a => `<span class="aftekst"><b>${esc(a.naam)}</b><small>${a.aantal ? hoeveel(a) : t('lijsten.nogLeeg')}</small></span>`;
/** a = {naam, aantal, kleur, beeld}, uit logic.js. extra = HTML die eroverheen ligt. */
export function afficheHtml(a, extra = '') {
  const beeld = beeldHtml(a.beeld);
  return `<span class="laf${beeld ? '' : ' kaal'}" style="${afficheStijl(a)}">${beeld}${tekstHtml(a)}${extra}</span>`;
}
const knop = (a, attr, inhoud) => `<button class="lafk" ${attr} aria-label="${esc(a.naam)}, ${hoeveel(a)}">${inhoud}</button>`;
/** Het affiche als knop. attr = wat een tik doet; de rest is voor VoiceOver. */
export const afficheKnop = (a, attr) => knop(a, attr, afficheHtml(a));
/** Hetzelfde affiche liggend, over de hele breedte, zoals de kop van de lijst als je hem opent (screen.js). Zo staat een nieuwe lijst in Activiteiten. */
export const afficheBreed = (a, attr) => { const beeld = beeldHtml(a.beeld); return knop(a, attr, `<span class="lafbreed${beeld ? '' : ' kaal'}" style="${afficheStijl(a, 'breed')}">${beeld}${tekstHtml(a)}</span>`) };
/** Heel klein, zonder tekst: net zo groot als een poster in een rij. De naam staat er dan naast. Voor een waaier is het te klein: dan alleen de eerste poster. */
export const afficheMini = ({ kleur, beeld: { waaier, ...beeld } }) => `<span class="laf mini" style="--laf:var(--lijst-${kleur})">${waaier ? beeldHtml({ breed: { b: waaier[0].p } }, 'w185') : beeldHtml(beeld, 'w300')}</span>`;
const lijstKnop = a => afficheKnop(a, a.lid ? `data-list="${esc(a.lid)}"` : 'data-act="kijklijst"');

/** Al je lijsten naast elkaar (Profiel, onderdeel Lijsten): je kijklijst staat altijd vooraan. Heb je er zelf nog geen, dan staat er een leeg affiche naast. */
export function lijstenMuur() {
  const eigen = affichesVan(), alle = [afficheKijklijst(), ...eigen];
  const nieuw = `<button class="lafk" data-act="lmake"><span class="laf leeg">${svg('plus', 2)}<b>${t('lijsten.nieuweLijst')}</b><small>${t('lijsten.waarvoor')}</small></span></button>`;
  return `<div class="lkoprij"><h2>${t('lijsten.hoeveel', { n: alle.length })}</h2>${nieuweKnop('lmake')}</div>${vensterHtml('lijsten', eigen.length ? alle : [...alle, null], a => (a ? lijstKnop(a) : nieuw), { cls: 'lafgrid' })}`;
}
/** De knop '+ Nieuwe lijst'. */
export const nieuweKnop = act => `<button class="lplus" data-act="${act}">${svg('plus', 2.3)}<span>${t('lijsten.nieuweLijst')}</span></button>`;
/** Je nieuwste lijsten in een rij die opzij rolt (het eerste onderdeel van Profiel). */
export function lijstenRij(max) {
  const eigen = affichesVan().slice(0, max);
  return eigen.length ? `<div class="hscroll lafrij">${eigen.map(lijstKnop).join('')}</div>` : `<p class="puitleg">${t('lijsten.geen')}</p>`;
}
