// Feature vrienden: de tab 'sociaal'. Met flags.vrienden: echte vrienden (blok S2: zoeken, verzoeken, code, ontvrienden,
// blokkeren; sheets 'vriend', 'vriendCode', 'geblokkeerden' en een knop in Instellingen). Zonder: de demo-inhoud en de
// voorbeeldchat (sheet 'chat').
import { APP_NAME, APP_LINK } from '../../app.config.js';
import { flags } from '../../flags.js';
import { registerTab, registerSheet } from '../../core/router.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, back, topS, keepTop, onSheetClose } from '../../core/sheets.js';
import { S, buildTab } from '../../core/shell.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { addTexts, t } from '../../core/i18n/index.js';
import { registerSettingsPart } from '../instellingen/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { viewSocial, drawChat } from './screen.js';
import { beginStand } from './logic.js';
import { echtAan, laadOpnieuw, zoek, wisZoek, persoon, vraag, vraagMetCode, accepteer, verwijder, blokkeerPersoon, deblokkeerPersoon } from './echt-logic.js';
import { viewEcht, zetZoekUitkomst, drawVriend, drawVriendCode, codeWaarde, drawGeblokkeerden, blokInstellingen } from './echt-screen.js';
import './style.css';

addTexts('nl', nl, 'vrienden'); addTexts('en', en, 'vrienden');
// alleen zichtbaar met echte vrienden (fase 2) of tijdens het bouwen (demo); Apple keurt voorbeeldinhoud af
const zichtbaar = () => flags.vrienden || flags.vriendenDemo;
const herteken = () => buildTab('sociaal');
const hertekenSheet = () => { const d = topS(); if (d && (d.k === 'vriend' || d.k === 'geblokkeerden' || d.k === 'settings')) keepTop() };
registerTab({
  id: 'sociaal', order: 40, nav: zichtbaar(), enabled: zichtbaar,
  view: m => (echtAan() ? viewEcht(m, herteken) : viewSocial(m)),
  reset: () => { beginStand(); wisZoek() }
});
registerSheet('chat', drawChat);
registerSheet('vriend', drawVriend);
registerSheet('vriendCode', drawVriendCode);
registerSheet('geblokkeerden', desc => drawGeblokkeerden(desc, hertekenSheet));
registerSettingsPart('acties', () => (echtAan() ? blokInstellingen() : ''));
// na een sheet (profiel gemaakt, iemand geblokkeerd…) de tab bijwerken
onSheetClose(() => { if (S.tab === 'sociaal' && echtAan()) herteken() });

const foutTekst = f => t('vrienden.echt.fout.' + f);
/** Een actie op iemand uitvoeren en daarna tab en sheet bijwerken. klaarTekst: sleutel onder vrienden.echt.klaar. */
async function doe(werk, klaarTekst, naam) {
  const r = await werk();
  if (r.fout) { feedback('fout'); toast(foutTekst(r.fout)) }
  else if (klaarTekst) toast(t('vrienden.echt.klaar.' + klaarTekst, { naam }));
  herteken(); hertekenSheet();
  return r;
}
const weergave = naam => persoon(naam).weergavenaam;

registerAttrs({
  soc(b, e, v) { S.soc = v; buildTab('sociaal') },
  chat: (b, e, v) => show({ k: 'chat', i: +v }),
  vriend: (b, e, v) => show({ k: 'vriend', naam: v }),
  async vrVraag(b, e, v) {
    const naam = weergave(v);
    const r = await doe(() => vraag(v), null, naam);
    if (r.ok) toast(t('vrienden.echt.klaar.' + (r.persoon.status === 'vrienden' ? 'vrienden' : 'verstuurd'), { naam: r.persoon.weergavenaam }));
  },
  vrJa: (b, e, v) => doe(() => accepteer(v), 'vrienden', weergave(v)),
  vrNee: (b, e, v) => doe(() => verwijder(v), 'geweigerd'),
  vrIn: (b, e, v) => doe(() => verwijder(v), 'ingetrokken'),
  vrDeblok: (b, e, v) => doe(() => deblokkeerPersoon(v), 'gedeblokkeerd', weergave(v))
});

registerActions({
  invite() {
    // alleen een link als er een echte is (APP_LINK); anders alleen de tekst
    if (navigator.share) navigator.share({ title: APP_NAME, text: t('vrienden.uitnodiging', { app: APP_NAME }), ...(APP_LINK ? { url: APP_LINK } : {}) }).catch(() => {});
    else toast(t('vrienden.uitnodigenBinnenkort'));
  },
  vriendenOpnieuw: () => { laadOpnieuw(herteken); herteken() },
  vriendCode: () => show({ k: 'vriendCode' }),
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
  toast(t('vrienden.echt.klaar.' + klaarTekst, { naam }));
  back(); herteken();
}

// Typen in het zoekveld van de tab: alleen het stuk eronder opnieuw tekenen (dan blijft het toetsenbord staan).
document.addEventListener('input', e => {
  if (e.target?.id !== 'vr-zoek') return;
  zoek(e.target.value, zetZoekUitkomst);
});
