// Startpunt van de app: opmaak, alle features registreren (features/index.js), dan opstarten.
// Met flags.accounts: na het eerste scherm de sessie (core/sessie.js): inlogpoort, of meteen de sync.
import './core/opafstand.js';   // als eerste: de laatst bekende vlaggen op afstand gelden dan voor alle andere modules
import { startMeting, punt, werk, wacht, metingen, metingKlaar } from './core/meting/index.js';   // alleen met flags.meten
import './styles/tokens.css';
import './styles/base.css';
import './ui/ui.css';
import './ui/instelrij.css';
import './ui/bevestig.css';
import './ui/invulveld.css';
import './ui/pas.css';
import './ui/pil.css';
import './ui/beweeg/beweeg.css';
import './styles/oud.css';   // opmaak van de schermen (één groot bestand, zie docs/later.md)
import './styles/opening.css';
import './styles/groot.css';   // tablet en laptop; per onderdeel staat de rest in zijn eigen groot.css
import { eersteScherm } from './core/adres.js';   // vóór de features: hij wil weten waar je was voordat de inlogpoort alles sluit
import './features/index.js';
import { meldSpoel, sluitOpening } from './core/opening.js';
import { bewaakOpenen, toonStoring } from './core/storing.js';
import { vulRandomUUID } from './core/uuid.js';
import { store } from './core/store/index.js';
import { t, applyPageTexts } from './core/i18n/index.js';
import { toast } from './core/toast.js';
import { registerRoute, navigate, genavigeerd } from './core/router.js';
import { registerAttrs, listen } from './core/actions.js';
import { bewaakTikken } from './core/tik.js';
import { S, goTab } from './core/shell.js';
import { initSheetSwipe } from './core/sheet-veeg.js';
import { orient } from './core/viewport.js';
import './core/toetsenbord.js';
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
import { poortOpen, startSessie } from './core/sessie.js';
import { onthoudenAccount } from './core/auth/index.js';
import { isBezoeker } from './core/bezoek.js';
import { isNative } from './core/platform.js';
import { haalVlaggen } from './core/opafstand.js';
import { isDicht, blijfDicht, gaDicht, gaVerversen, bewaakVlaggen } from './core/dicht.js';
import { alleenApp, toonAlleenApp } from './core/telefoon.js';
import { wekker } from './core/wekker.js';
import { bewaakFouten } from './core/fouten.js';
import { topS } from './core/sheets.js';
import { toonWerkBij } from './core/nieuweversie.js';
import { flags } from './flags.js';

if (!import.meta.env.DEV) bewaakFouten(() => topS()?.k || S.tab);   // op de testserver gaat er steeds iets stuk, dat hoeft niemand te tellen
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

const naarApp = alleenApp();   // de website op een telefoon: daar hoort de app
let eerst = null;   // op de website wacht de spoel hier nog even op: het inlogscherm
/** → '' als alles er staat, of wat er misging (core/storing.js). */
async function open() {
  if (naarApp) { eerst = Promise.resolve(); toonAlleenApp(naarApp).catch(e => console.warn('Kijken of de website hier toch mag mislukt:', e)); return '' }   // alleen een knop naar de App Store
  if (isDicht()) { eerst = Promise.resolve(); blijfDicht().catch(e => console.warn('Kijken of Fillem weer open mag mislukt:', e)); return '' }   // de noodknop staat aan
  let klaar = wacht('opslag');
  const st = await store.init({ onBlocked: () => toonStoring('tabbladen') });
  klaar(); klaar = wacht('tmdb-cache');
  await loadMetaCache();   // laat verlopen TMDB-gegevens meteen weg (6-maandenregel)
  klaar(); klaar = werk('eerste scherm');
  initSheetSwipe();
  startPosterCache();   // alleen in de iOS-app (flags.posterCacheNative): posters uit de eigen cache
  eersteScherm(); orient();
  wekker.opTik(naar => { if (naar && !poortOpen()) navigate(naar) });   // iOS-app: op een melding getikt. Was de app dicht, dan komt die tik nu pas binnen
  klaar(); punt('eerste scherm');
  // alleen met flags.accounts. Zonder account kun je zonder de inlogcode niets: dan → 'openen', met uitleg en een knop
  const sessie = startSessie().catch(e => { console.error('Sessie starten mislukt:', e); return onthoudenAccount() || isBezoeker() ? '' : 'openen' }).then(mis => { genavigeerd(); return mis });
  // vlaggen op afstand (alleen met flags.accounts): de noodknoppen meteen, min_versie als melding, de rest bij de volgende start
  const noodknop = () => import('./core/tmdb/noodknop.js').then(n => n.wisTmdbGegevens());
  if (flags.tmdbUit) noodknop().catch(() => {});
  const seintjes = { bijDicht: gaDicht, bijOud: gaVerversen, ...(isNative() && { bijBijwerken: toonWerkBij }), bijTmdbUit: () => { const nieuw = !flags.tmdbUit; noodknop().then(() => { if (nieuw) toast(t('ui.tmdbUit')) }).catch(() => {}) } };
  haalVlaggen({ bijBijwerken: () => toast(t('ui.werkBij')), ...seintjes }); bewaakVlaggen(seintjes);   // op de website is het bij het openen genoeg
  if (flags.accounts && !onthoudenAccount() && !isBezoeker()) eerst = sessie;
  // Achtergrondwerk na het openingsscherm, zodat de TMDB-aanvragen van het eerste scherm voorgaan:
  // 6-maandenregel (eigen films en makers op tijd verversen, ook dagelijks; het opruimen zelf deed loadMetaCache al)
  // en streaming-info van je kijklijst verversen als die ouder is dan een week.
  opRustigMoment(() => { startBewaarRegel(); refreshWatchlist() }, 2200);
  return st.filmsOk ? '' : st.reden === 'migratie' ? 'omzetten' : 'gegevens';
}
const geopend = bewaakOpenen();   // duurt het te lang of gaat het mis: uitleg en een knop, nooit een spoel die blijft staan
open().catch(e => { console.error('Openen mislukt:', e); return 'openen' })
  .then(mis => { geopend(mis); sluitOpening(eerst); return eerst }).then(mis => { if (mis) toonStoring(mis) });   // de spoel gaat zacht over in de app, of in het inlogscherm

if (!naarApp) startPwa();   // het scherm met de knop naar de App Store bewaren we niet: zo is het altijd het nieuwste
startTikBovenaan();   // iOS-app: tik op de statusbalk = naar boven
startMuis();   // website: pijlen bij rijen, en de pagina rollen met het toetsenbord
startStatusbalk().catch(() => {});   // iOS-app: lichte tekst in de statusbalk

// alleen tijdens het bouwen: handvat voor tests in de browser (niet in de gebouwde app)
if (import.meta.env.DEV) window.__kb = { navigate, S, parseR, fmtR, search, store, META, T, milestones, tmdbRustig, meting: metingen, metingKlaar, get SERV() { return SERV } };
