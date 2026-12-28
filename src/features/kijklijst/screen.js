// Je kijklijst: wat je nog wilt zien. Hij staat vooraan bij je lijsten (Profiel, onderdeel Lijsten) en ziet er net zo uit als een eigen lijst.
import { S } from '../../core/shell.js';
import { onderwegHtml } from '../../core/onderweg.js';
import { t } from '../../core/i18n/index.js';
import { alsFilm, gesorteerd, itemTitle } from '../lijsten/logic.js';
import { erinVan, keuzeRegel, programmaPagina, tekenErbij, toonAlles } from '../lijsten/screen.js';
import { menuVenster, rij, vak, volgRij } from '../lijsten/menu.js';
import { VOLG, alsItem as item, kijkVolg as volg, heleKijklijst, hasServices, watchSorted, dienstenOnbekend, haalOp } from './logic.js';

/** Films van je kijklijst in de volgorde die je koos: [{id, t, at}] */
export const opVolg = ds => gesorteerd(ds.map(item), volg());
const zin = (kop, uitleg) => `<p class="lleeg"><b>${t(kop)}</b><br>${t(uitleg)}</p>`;

/** 'Mijn diensten' staat aan: alleen wat daarop staat. */
const dienstenRegel = n => ({ onder: hasServices() ? t('kijklijst.opDiensten', { films: t('lijsten.aantal', { n }) }) : t('kijklijst.mijnDiensten'), knoppen: toonAlles() });
function leeg() {
  if (!heleKijklijst().length) return onderwegHtml() || zin('kijklijst.leeg', 'kijklijst.leegUitleg');
  const wacht = dienstenOnbekend(); if (wacht) return `<p class="lleeg">${t(wacht)}</p>`;
  return hasServices() ? zin('kijklijst.nietsOpDiensten', 'kijklijst.nietsOpDienstenUitleg') : '';
}
const erin = () => erinVan(heleKijklijst());
/** Terwijl je onderin typt. */
export const tekenTypen = d => tekenErbij(d.q, erin());
/** Venster 'kijklijst'. desc: {gekozen, q} */
export function drawKijklijst(desc) {
  haalOp();
  const items = watchSorted().map(item), keus = desc.gekozen != null && items.find(it => String(it.id) === String(desc.gekozen)); if (!keus) desc.gekozen = null;
  const kies = S.onMine && !hasServices() ? `<div class="notice"><span>${t('kijklijst.kiesDiensten')}</span><button data-act="services">${t('kijklijst.kiezen')}</button></div>` : '';
  programmaPagina({ naam: t('ui.kijklijst'), blok: 'kijklijst', films: gesorteerd(items, volg()).map(alsFilm), menu: 'kijkMenu', gekozen: desc.gekozen, q: desc.q, erin: erin(),
    ...(keus ? keuzeRegel(itemTitle(keus)) : S.onMine ? dienstenRegel(items.length) : { onder: items.length ? t('lijsten.aantal', { n: items.length }) : '' }),
    leeg: leeg(), na: kies + (hasServices() ? `<p class="src">${t('kijklijst.bron')}</p>` : '') });
}

/** Venster 'kijkMenu'. desc: {volg: is de rij Volgorde open} */
export function drawKijkMenu(desc) {
  menuVenster(t('ui.kijklijst'),
    vak('data-act="lijstTyp"', 'plus', t('lijsten.filmsErbij')) + vak('data-act="lijstKies"', 'dice', t('lijsten.kiesEen')) + vak('data-act="kijkDiensten"', 'tv', t('kijklijst.mijnDiensten'), S.onMine),
    volgRij(VOLG, volg(), desc.volg) + (heleKijklijst().length ? rij('data-act="lijstDeel"', 'share', t('lijsten.deel')) : ''));
}
