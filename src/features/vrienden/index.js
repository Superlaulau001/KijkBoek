// Feature vrienden: de tab 'sociaal'. Met flags.vrienden: echte vrienden (blok S2: zoeken, verzoeken, code, ontvrienden,
// blokkeren; sheets 'vriendCode', 'geblokkeerden' en een knop in Instellingen) en het profiel van een ander (blok S3:
// sheets 'vriend' en 'lijstVan'). Zonder: de voorbeeldversie (demo/bron.js) in vier delen (screen.js).
import { APP_NAME, APP_LINK } from '../../app.config.js';
import { flags } from '../../flags.js';
import { registerTab, registerSheet } from '../../core/router.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, back, naar, topS, keepTop, onSheetClose, registerSheetRefresh } from '../../core/sheets.js';
import { S, buildTab } from '../../core/shell.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { addTexts, t } from '../../core/i18n/index.js';
import { registerSettingsPart } from '../instellingen/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { viewVrienden } from './screen.js';
import { beginStand } from './delen.js';
import { kiesDeel, opnieuw, thuis, verzoek } from './actions.js';
import { vergeet as vergeetDemo } from './demo/bron.js';
import { echtAan, laadOpnieuw, zoek, wisZoek, persoon, vraag, vraagMetCode, accepteer, verwijder, blokkeerPersoon, deblokkeerPersoon, vergeetEcht } from './echt-logic.js';
import { viewEcht, zetZoekUitkomst, drawVriendCode, codeWaarde, drawGeblokkeerden, blokInstellingen } from './echt-screen.js';
import { laadProfielVan, vergeetProfielVan, profielVanStand, EERST, MEER, vergeetAlles as vergeetProfielen } from './profielvan-logic.js';
import { drawVriend, drawLijstVan, drawReviewsVan } from './profielvan-screen.js';
import { laadActiviteit, meerActiviteit, vergeetActiviteitVan, vergeetActiviteit } from './activiteit-logic.js';
import { drawSamen } from './samen-screen.js';
import { drawVriendLijst } from './alles-screen.js';
import './samen-actions.js';
import { bijUitloggen } from '../../core/sessie.js';
import { zetActiviteit } from './activiteit-screen.js';
import { zetChats } from '../chat/screen.js';
import './style.css';
import './samen.css';

addTexts('nl', nl, 'vrienden'); addTexts('en', en, 'vrienden');
bijUitloggen(() => { vergeetEcht(); vergeetActiviteit(); vergeetProfielen(); vergeetDemo() });
// alleen zichtbaar met echte vrienden (fase 2) of tijdens het bouwen (demo); Apple keurt voorbeeldinhoud af
const zichtbaar = () => flags.vrienden || flags.vriendenDemo;
const herteken = () => buildTab('sociaal');
const hertekenSheet = () => { const d = topS(); if (d && (d.k === 'vriend' || d.k === 'geblokkeerden' || d.k === 'settings')) keepTop() };
registerTab({
  id: 'sociaal', order: 40, nav: zichtbaar(), enabled: zichtbaar,
  view: m => (echtAan() ? viewEcht(m, herteken) : viewVrienden(m)),
  reset: () => { beginStand(); opnieuw(); wisZoek() }, thuis,
  // nieuwe filmgegevens (posters, titels): alleen het blok activiteit bijwerken, zodat typen in het zoekveld doorgaat
  refresh: () => (echtAan() ? (zetActiviteit(), zetChats()) : herteken())
});
registerSheet('vriend', desc => (echtAan() ? drawVriend(desc, hertekenSheet) : drawSamen(desc)));
registerSheet('lijstVan', desc => (echtAan() ? drawLijstVan : drawVriendLijst)(desc));
registerSheet('reviewsVan', drawReviewsVan);
// TMDB-gegevens (posters, titels) binnen: profiel en lijst opnieuw tekenen
['vriend', 'lijstVan', 'reviewsVan'].forEach(k => registerSheetRefresh(k, keepTop));
registerSheet('vriendCode', drawVriendCode);
registerSheet('geblokkeerden', desc => drawGeblokkeerden(desc, hertekenSheet));
registerSettingsPart('acties', () => (echtAan() ? blokInstellingen() : ''));
// na een sheet (profiel gemaakt, iemand geblokkeerd…) de tab bijwerken
onSheetClose(() => { if (S.tab === 'sociaal' && echtAan()) herteken() });

const foutTekst = f => t('vrienden.echt.fout.' + f);
const weergave = naam => persoon(naam).weergavenaam;
/**
 * Een actie op iemand (gebruikersnaam) uitvoeren en daarna tab en sheet bijwerken. klaarTekst: sleutel onder
 * vrienden.echt.klaar. Jullie relatie is veranderd, dus wat je van zijn profiel mag zien ook: dat opnieuw ophalen.
 */
async function doe(werk, klaarTekst, wie) {
  const naam = weergave(wie), r = await werk();
  if (r.fout) { feedback('fout'); toast(foutTekst(r.fout)) }
  else { vergeetProfielVan(wie); vergeetActiviteitVan(wie); if (klaarTekst) toast(t('vrienden.echt.klaar.' + klaarTekst, { naam })) }
  herteken(); hertekenSheet();
  return r;
}

registerAttrs({
  soc: (b, e, v) => kiesDeel(v),
  vriend: (b, e, v) => naar({ k: 'vriend', naam: v }),
  async vrVraag(b, e, v) {
    const r = await doe(() => vraag(v), null, v);
    if (r.ok) toast(t('vrienden.echt.klaar.' + (r.persoon.status === 'vrienden' ? 'vrienden' : 'verstuurd'), { naam: r.persoon.weergavenaam }));
  },
  vrJa: (b, e, v) => (echtAan() ? doe(() => accepteer(v), 'vrienden', v) : verzoek(v, true)),
  vrNee: (b, e, v) => (echtAan() ? doe(() => verwijder(v), 'geweigerd', v) : verzoek(v, false)),
  vrIn: (b, e, v) => doe(() => verwijder(v), 'ingetrokken', v),
  vrDeblok: (b, e, v) => doe(() => deblokkeerPersoon(v), 'gedeblokkeerd', v),
  // profiel van een ander (S3)
  pvSort(b, e, v) { const d = topS(); if (d && (d.k === 'vriend' || d.k === 'vanVriend')) { d.sort = v; d.n = 0; keepTop() } },
  pvLijst(b, e, v) { const d = topS(); if (d && d.k === 'vriend') show({ k: 'lijstVan', naam: d.naam, id: v }) }
});

registerActions({
  invite() {
    // alleen een link als er een echte is (APP_LINK); anders alleen de tekst
    if (navigator.share) navigator.share({ title: APP_NAME, text: t('vrienden.uitnodiging', { app: APP_NAME }), ...(APP_LINK ? { url: APP_LINK } : {}) }).catch(() => {});
    else toast(t('vrienden.uitnodigenBinnenkort'));
  },
  vriendenOpnieuw: () => { laadOpnieuw(herteken); laadActiviteit(zetActiviteit, { opnieuw: true }); herteken() },
  vrActMeer: () => meerActiviteit(zetActiviteit),
  vriendCode: () => show({ k: 'vriendCode' }),
  pvMeer() { const d = topS(); if (d && (d.k === 'vriend' || d.k === 'vanVriend')) { d.n = (d.n || EERST) + MEER; keepTop() } },
  pvReviews() { const d = topS(); if (d && d.k === 'vriend') show({ k: 'reviewsVan', naam: d.naam, weergavenaam: profielVanStand(d.naam).profiel?.weergavenaam }) },
  pvReviewsMeer() { const d = topS(); if (d && d.k === 'reviewsVan') { d.n = (d.n || 50) + 50; keepTop() } },
  pvOpnieuw() { const d = topS(); if (d && d.k === 'vriend') { laadProfielVan(d.naam, hertekenSheet, { opnieuw: true }); keepTop() } },
  geblokkeerden: () => show({ k: 'geblokkeerden' }),
  async vriendCodeStuur() {
    const d = topS(); if (!d || d.k !== 'vriendCode' || d.bezig) return;
    Object.assign(d, { code: codeWaarde(), fout: null, bezig: true }); keepTop();
    const r = await vraagMetCode(d.code);
    d.bezig = false;
    if (topS() !== d) return;   // intussen weggeveegd
    if (r.fout) { d.fout = r.fout; feedback('fout'); keepTop(); return }
    toast(t('vrienden.echt.klaar.' + (r.persoon.status === 'vrienden' ? 'vrienden' : 'verstuurd'), { naam: r.persoon.weergavenaam }));
    back(); herteken();
  },
  // eerste tik: uitleg en 'Ja, …'; tweede tik: echt doen
  vriendOntvriend: () => bevestigEnDoe('ontvrienden', naam => verwijder(naam), 'ontvriend'),
  vriendBlokkeer: () => bevestigEnDoe('blokkeren', naam => blokkeerPersoon(naam, weergave(naam)), 'geblokkeerd')
});

async function bevestigEnDoe(soort, werk, klaarTekst) {
  const d = topS(); if (!d || d.k !== 'vriend' || d.bezig) return;
  if (d.bevestig !== soort) { d.bevestig = soort; keepTop(); return }
  const naam = weergave(d.naam);
  d.bezig = true; keepTop();
  const r = await werk(d.naam);
  d.bezig = false;
  if (topS() !== d) return;
  if (r.fout) { d.bevestig = null; feedback('fout'); toast(foutTekst(r.fout)); keepTop(); return }
  vergeetProfielVan(d.naam); vergeetActiviteitVan(d.naam);
  toast(t('vrienden.echt.klaar.' + klaarTekst, { naam }));
  back(); herteken();
}

// Typen in het zoekveld van de tab: alleen het stuk eronder opnieuw tekenen (dan blijft het toetsenbord staan).
document.addEventListener('input', e => {
  if (e.target?.id !== 'vr-zoek') return;
  zoek(e.target.value, zetZoekUitkomst);
});
