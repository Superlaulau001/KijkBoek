// Startpunt van de app: opmaak, alle features registreren (features/index.js), dan opstarten.
// Met flags.accounts: na het eerste scherm de sessie (core/sessie.js): inlogpoort, of meteen de sync.
import './core/opafstand.js';   // als eerste: de laatst bekende vlaggen op afstand gelden dan voor alle andere modules
import { startMeting, punt, werk, wacht, metingen, metingKlaar } from './core/meting/index.js';   // alleen met flags.meten
import './styles/tokens.css';
import './styles/base.css';
import './ui/ui.css';
import './styles/oud.css';   // opmaak van de schermen (één groot bestand, zie docs/later.md)
import './styles/opening.css';
import './styles/groot.css';   // tablet en laptop; per onderdeel staat de rest in zijn eigen groot.css
import { eersteScherm } from './core/adres.js';   // vóór de features: hij wil weten waar je was voordat de inlogpoort alles sluit
import './features/index.js';
import { meldSpoel, sluitOpening } from './core/opening.js';
import { vulRandomUUID } from './core/uuid.js';
import { store } from './core/store/index.js';
import { t, applyPageTexts } from './core/i18n/index.js';
import { toast } from './core/toast.js';
import { registerRoute, navigate, genavigeerd } from './core/router.js';
import { registerAttrs, listen } from './core/actions.js';
import { bewaakTikken } from './core/tik.js';
import { S, goTab } from './core/shell.js';
import { initSheetSwipe } from './core/sheets.js';
import { orient } from './core/viewport.js';
import { T } from './core/tmdb/client.js';
import { META, loadMetaCache, startBewaarRegel, refreshWatchlist, tmdbRustig } from './core/tmdb/meta.js';
import { search } from './core/eigenzoeken.js';
import { opRustigMoment } from './core/rust.js';
import { SERV } from './core/diensten.js';
import { milestones } from './core/films.js';
import { fmtR, parseR } from './core/format.js';
import { startPwa } from './core/pwa.js';
import { startPosterCache } from './core/posters.js';
import { startTikBovenaan } from './core/bovenaan.js';
import { startMuis } from './core/muis.js';
import { startStatusbalk } from './core/statusbalk.js';
import { startSessie } from './core/sessie.js';
import { onthoudenAccount } from './core/auth/index.js';
import { isBezoeker } from './core/bezoek.js';
import { haalVlaggen } from './core/opafstand.js';
import { isDicht, blijfDicht, gaDicht, bewaakVlaggen } from './core/dicht.js';
import { flags } from './flags.js';

meldSpoel();   // iOS-app: zodra de spoel van de pagina er staat, mag het opstartscherm van iOS weg
vulRandomUUID();   // iPhone via http://…local (geen https): crypto.randomUUID aanvullen, zie core/uuid.js

// tabs wisselen: data-tab="zoek" en route navigate('tab', {id}); als laatste geregistreerd, na de features
registerAttrs({ tab: (b, e, v) => goTab(v) });
registerRoute('tab', ({ id }) => goTab(id));
bewaakTikken();   // vóór listen: een veeg door een rij is geen klik
listen();

applyPageTexts();   // <html lang> en de aria-labels uit index.html in de app-taal

// opstartmeting (flags.meten, alleen om te testen): de eerste 30 seconden, te zien in Instellingen → Opstartmeting
punt('code geladen');
startMeting({ standVan: () => ({ films: store.films.all().length, tmdb: META.size, dom: document.getElementsByTagName('*').length, img: document.images.length }) });

(async () => {
  if (isDicht()) { sluitOpening(Promise.resolve()); return blijfDicht() }   // website: de noodknop staat aan
  let klaar = wacht('opslag');
  const st = await store.init({ onBlocked: () => toast(t('ui.sluitAndereTabs')) });
  klaar(); klaar = wacht('tmdb-cache');
  if (!st.filmsOk) toast(t(st.reden === 'migratie' ? 'ui.omzettenMislukt' : 'ui.gegevensNietGeladen'));
  await loadMetaCache();   // laat verlopen TMDB-gegevens meteen weg (6-maandenregel)
  klaar(); klaar = werk('eerste scherm');
  initSheetSwipe();
  startPosterCache();   // alleen in de iOS-app (flags.posterCacheNative): posters uit de eigen cache
  eersteScherm(); orient();
  klaar(); punt('eerste scherm');
  const sessie = startSessie().catch(e => console.error('Sessie starten mislukt:', e)).then(genavigeerd);   // alleen met flags.accounts
  // vlaggen op afstand (alleen met flags.accounts): de noodknoppen meteen, min_versie als melding, de rest bij de volgende start
  const noodknop = () => import('./core/tmdb/noodknop.js').then(n => n.wisTmdbGegevens());
  if (flags.tmdbUit) noodknop().catch(() => {});
  const seintjes = { bijDicht: gaDicht, bijTmdbUit: () => { const nieuw = !flags.tmdbUit; noodknop().then(() => { if (nieuw) toast(t('ui.tmdbUit')) }).catch(() => {}) } };
  haalVlaggen({ ...seintjes, bijBijwerken: () => toast(t('ui.werkBij')) }); bewaakVlaggen(seintjes);
  sluitOpening(flags.accounts && !onthoudenAccount() && !isBezoeker() ? sessie : null);   // de spoel gaat zacht over in de app, of in het inlogscherm
  // Achtergrondwerk na het openingsscherm, zodat de TMDB-aanvragen van het eerste scherm voorgaan:
  // 6-maandenregel (eigen films en makers op tijd verversen, ook dagelijks; het opruimen zelf deed loadMetaCache al)
  // en streaming-info van je kijklijst verversen als die ouder is dan een week.
  opRustigMoment(() => { startBewaarRegel(); refreshWatchlist() }, 2200);
})();

startPwa();
startTikBovenaan();   // iOS-app: tik op de statusbalk = naar boven
startMuis();   // website: pijlen bij rijen, en de pagina rollen met het toetsenbord
startStatusbalk().catch(() => {});   // iOS-app: lichte tekst in de statusbalk

// alleen tijdens het bouwen: handvat voor tests in de browser (niet in de gebouwde app)
if (import.meta.env.DEV) window.__kb = { navigate, S, parseR, fmtR, search, store, META, T, milestones, tmdbRustig, meting: metingen, metingKlaar, get SERV() { return SERV } };
