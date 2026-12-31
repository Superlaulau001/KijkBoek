// De knoppen van het account in Instellingen: uitloggen, je gegevens downloaden, je account verwijderen, en weggooien wat de server weigert. Ze werken in het nieuwe
// scherm en in het oude (flags.instellingenLijst uit). Tekenen: instelling-screen.js, en voor het oude scherm accountBlok in screen.js.
import { flags } from '../../flags.js';
import { APP_NAME } from '../../app.config.js';
import { registerActions, vraagZeker, zeker } from '../../core/actions.js';
import { $ } from '../../core/dom.js';
import { feedback } from '../../core/feedback/index.js';
import { t } from '../../core/i18n/index.js';
import { registerSheet } from '../../core/router.js';
import { shareFile, teLaat } from '../../core/share.js';
import { keepTop, show, topS } from '../../core/sheets.js';
import { store } from '../../core/store/index.js';
import { toast, zeg } from '../../core/toast.js';
import { zodraLos } from '../../core/vinger.js';
import { afRing } from '../../ui/beweeg/ring.js';
import { tekenWoorden } from '../../ui/beweeg/woord.js';
import { registerInstelling } from '../instellingen/lijst.js';
import { metBezig, registerSettingsPart, watLoopt } from '../instellingen/logic.js';
import { hertekenInstellingen, hertekenMet, inInstellingen } from '../instellingen/open.js';
import { bestandKlaar, gegevensBestand, gooiGeweigerdWeg, legKlaar, P, uitloggen, verwijderAccount } from './logic.js';
import { accountBlok, paginaRegel, syncStand, uitWaarschuwing } from './screen.js';
import { accountRegel, bewaarDeel, drawAccountWeg, overRijen, standDeel, uitlogRegel } from './instelling-screen.js';

const LEES = 1800;   // zo lang zegt de knop dat je gegevens bewaard zijn
let klok = 0;
const tekenDownload = () => hertekenMet('mijnGegevens');
/** Je hebt je bestand: de knop zegt dat even (metBezig tekent hem zo opnieuw). Is hij niet meer te zien (het oude scherm, of je ging al terug), dan een melding. */
function zegBewaard() {
  if (!flags.instellingenLijst || !inInstellingen()) return toast(t('account.gedownload'));
  P.bewaard = true; zeg(t('account.gedownload')); klok = setTimeout(() => { P.bewaard = false; tekenDownload() }, LEES);
}
/** Ophalen en delen. Het delen begint meteen als het bestand er al is: het deelmenu mag alleen vlak na een tik open. */
async function mijnGegevens() {
  if (watLoopt()) return;
  let b = bestandKlaar(); clearTimeout(klok); P.bewaard = false;
  await metBezig('downloaden', tekenDownload, async () => {
    try {
      b ||= await gegevensBestand(); await shareFile(b.blob, b.naam, 'application/json', APP_NAME);
      legKlaar(null); if (b.volledig) zegBewaard(); else toast(t('account.gedownloadOnvolledig'));
    } catch (e) {
      const nogEens = b && teLaat(e); legKlaar(nogEens ? b : null);   // het ophalen duurde te lang voor het deelmenu: de volgende tik deelt meteen
      toast(t(nogEens ? 'account.downloadNogEens' : e && e.name === 'AbortError' ? 'account.nietBewaard' : 'account.downloadMislukt'));
    }
  });
}

async function accountVerwijderen() {
  const desc = topS(), teken = () => hertekenMet('accountVerwijderen'); if (!desc || watLoopt()) return;
  if (!zeker(desc, 'verwijderBevestig')) return teken();
  desc.verwijderBevestig = false; P.email = '';
  const r = await metBezig('verwijderen', teken, verwijderAccount);
  if (r.fout) { feedback('fout'); if (!P.open) toast(t('account.verwijderFout.' + r.fout)) }   // staat de poort er, dan staat het daar al bij (core/sessie toonPoort)
}

async function geweigerdWeg() {
  const desc = topS(); if (!desc) return;
  if (!zeker(desc, 'geweigerdBevestig')) return hertekenMet('geweigerdWeg');
  desc.geweigerdBevestig = false;
  let tekst = 'geweigerdWeggegooid'; try { await gooiGeweigerdWeg() } catch (e) { console.error('Weggooien mislukt:', e); feedback('fout'); tekst = 'fout.onbekend' }
  hertekenInstellingen(); toast(t('account.' + tekst));
}

async function logUit() {
  if (watLoopt()) return;   // twee keer tikken: één keer uitloggen
  const desc = topS(), toch = !!(desc && desc.uitWaarschuwing);
  if (toch && !zeker(desc, 'uitWaarschuwing', desc.uitWaarschuwing)) return;   // de waarschuwing staat er nog maar net
  P.email = '';   // gedeelde telefoon: het adres niet laten staan in de poort
  const r = await metBezig('uitloggen', hertekenInstellingen, () => uitloggen({ toch }));
  if (r.fout) { feedback('fout'); return toast(t('account.fout.' + r.fout)) }
  if (!r.nietVerstuurd) return;
  if (desc && topS() === desc) { vraagZeker(desc, 'uitWaarschuwing', r.nietVerstuurd); keepTop() } else toast(uitWaarschuwing(r.nietVerstuurd));
}

/** Wat er nog naar je account moet, veranderde terwijl je ernaar keek. Staat alles er nu, dan wordt het rondje een vinkje en verandert de zin mee. */
function volgStand() {
  const ring = () => $('#panel .irstand .bw-ring'), klaar = () => !!ring()?.classList.contains('af'), was = klaar();
  tekenWoorden(() => [$('#panel .irstand p')], hertekenInstellingen); if (!was && klaar()) afRing(ring(), { kort: true });
}

if (flags.accounts) {
  registerActions({ mijnGegevens, accountVerwijderen, geweigerdWeg, uitloggen: logUit, accountWeg: () => show({ k: 'accountWeg', over: true }) },
    { account: { mijnGegevens: 'profiel', accountVerwijderen: 'profiel', geweigerdWeg: 'profiel', uitloggen: 'profiel', accountWeg: 'profiel' } });
  registerSheet('accountWeg', drawAccountWeg);   // een korte vraag over de pagina heen: geen eigen adres
  store.subscribe(e => { if (['sync', 'verstuurd'].includes(e.type) && inInstellingen() && P.syncStand !== syncStand()) zodraLos(volgStand) });
  registerSettingsPart('acties', accountBlok); registerSettingsPart('over', () => (flags.instellingenLijst ? overRijen : paginaRegel)());
  registerSettingsPart('stand', standDeel); registerSettingsPart('bewaren', bewaarDeel);
  registerInstelling(accountRegel); registerInstelling(uitlogRegel);
}
