// Je kijklijst: wat je nog wilt zien. Hij staat vooraan bij je lijsten (Profiel, onderdeel Lijsten) en ziet er net zo uit als een eigen lijst.
import { S } from '../../core/shell.js';
import { getSetting } from '../../core/settings.js';
import { onderwegHtml } from '../../core/onderweg.js';
import { t } from '../../core/i18n/index.js';
import { afficheKijklijst, alsFilm, gesorteerd, itemTitle } from '../lijsten/logic.js';
import { keuzeRegel, lijstPagina, toonAlles } from '../lijsten/screen.js';
import { menuVenster, rij, vak, volgRij } from '../lijsten/menu.js';
import { heleKijklijst, hasServices, watchSorted, dienstenOnbekend, haalOp } from './logic.js';

/** De volgordes van je kijklijst: je hebt deze films nog niet gezien, dus niet op cijfer. */
const VOLG = ['laatst', 'jaar', 'titel'], volg = () => (VOLG.includes(getSetting('kijkVolg')) ? getSetting('kijkVolg') : 'laatst');
const item = d => ({ id: d.id, t: d.t, at: d.watchAt || d.upd });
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
/** Venster 'kijklijst'. desc: {gekozen} */
export function drawKijklijst(desc) {
  haalOp();
  const items = watchSorted().map(item), keus = desc.gekozen != null && items.find(it => String(it.id) === String(desc.gekozen)); if (!keus) desc.gekozen = null;
  const kies = S.onMine && !hasServices() ? `<div class="notice"><span>${t('kijklijst.kiesDiensten')}</span><button data-act="services">${t('kijklijst.kiezen')}</button></div>` : '';
  lijstPagina({ a: afficheKijklijst(), blok: 'kijklijst', films: gesorteerd(items, volg()).map(alsFilm), menu: 'kijkMenu', gekozen: desc.gekozen,
    ...(keus ? keuzeRegel(itemTitle(keus)) : S.onMine ? dienstenRegel(items.length) : { onder: t('lijsten.aantal', { n: items.length }) }),
    leeg: leeg(), na: kies + (hasServices() ? `<p class="src">${t('kijklijst.bron')}</p>` : '') });
}

/** Venster 'kijkMenu'. desc: {volg: is de rij Volgorde open} */
export function drawKijkMenu(desc) {
  menuVenster(t('ui.kijklijst'),
    vak('data-tab="browse"', 'plus', t('lijsten.filmsErbij')) + vak('data-act="lijstKies"', 'dice', t('lijsten.kiesEen')) + vak('data-act="kijkDiensten"', 'tv', t('kijklijst.mijnDiensten'), S.onMine),
    volgRij(VOLG, volg(), desc.volg) + (heleKijklijst().length ? rij('data-act="lijstDeel"', 'share', t('lijsten.deelAffiche')) : ''));
}
