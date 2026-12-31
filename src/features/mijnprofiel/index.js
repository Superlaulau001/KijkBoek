// Feature mijnprofiel (fase 2, blok S1): je profiel, voor vrienden (flags.vrienden) en voor je filmpas (flags.filmpas). 'Wie ziet je films' en 'Jouw code' in
// Instellingen, en de sheets 'profielMaken' en 'profielBewerken'.
// De gegevens zelf: core/gedeeld/profiel.js. Niet te verwarren met de tab Profiel (features/profiel, je getallen).
import { APP_NAME } from '../../app.config.js';
import { $ } from '../../core/dom.js';
import { registerSheet } from '../../core/router.js';
import { registerActions, registerAttrs, zeker, eenKeer } from '../../core/actions.js';
import { show, back, topS, keepTop, refreshSheet } from '../../core/sheets.js';
import { markStale, render } from '../../core/shell.js';
import { addTexts, t } from '../../core/i18n/index.js';
import { feedback } from '../../core/feedback/index.js';
import { toast, zeg } from '../../core/toast.js';
import { shareText } from '../../core/share.js';
import { kiesKnop } from '../../ui/beweeg/vak.js';
import { onthoudWoord } from '../../ui/beweeg/woord.js';
import { kiesRij } from '../../ui/instelrij.js';
import { onthoudDoe, zetKlaar } from '../../ui/doeknop.js';
import { registerInstelling } from '../instellingen/lijst.js';
import { registerSettingsPart } from '../instellingen/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { herkans, laadOpnieuw, ververs, controleerNaam, maak, bewaar, beginVan, watGetypt, huidigProfiel, zetOpenbaar, vernieuwCode, haalCode, vergeetMijnProfiel } from './logic.js';
import { bijUitloggen } from '../../core/sessie.js';
import { opOnline, opVoorgrond } from '../../core/levensloop.js';
import { zodraLos } from '../../core/vinger.js';
import { opProfiel } from '../../core/gedeeld/profiel.js';
import { profielBlok, drawProfielMaken, drawProfielBewerken, volgProfiel, foutTekst as waarom, formulierWaarden, zetNaamStatus, zetFoutWeg } from './screen.js';
import { codeRegel, zichtbaarRegel } from './instelling-screen.js';
import { hertekenInstellingen, inInstellingen } from '../instellingen/open.js';
import { zetWoorden } from '../profiel/mij-logic.js';

addTexts('nl', nl, 'mijnprofiel'); addTexts('en', en, 'mijnprofiel');
bijUitloggen(vergeetMijnProfiel);
registerSheet('profielMaken', drawProfielMaken);
registerSheet('profielBewerken', drawProfielBewerken);
registerSettingsPart('acties', profielBlok);   // toont niets zolang flags.vrienden uit staat
registerInstelling(zichtbaarRegel); registerInstelling(codeRegel);

const foutTekst = (fout, deels) => waarom({ fout, deels });
const knop = () => $('#panel [data-act="profielOpslaan"]');
/** Het formulier opnieuw tekenen: de knop vertelt mee hoe ver het is. */
const teken = () => { const erna = onthoudDoe(knop()); keepTop(); erna(knop()) };
const isFormulier = d => d && (d.k === 'profielMaken' || d.k === 'profielBewerken');
/** Je naam staat bovenaan de tab Profiel, en Vrienden vroeg je om een profiel. Die tab kan nog te zien zijn: op een laptop links, naast de quiz. */
const overalBij = () => { markStale('sociaal', 'profiel'); render(false) };
let kiest = false;   // je zette net openbaar of prive aan, of vroeg een nieuwe code: dan komt het opnieuw tekenen pas als dat klaar is
/** Wat er van je profiel open staat, volgt. Staat het formulier er al, dan niet opnieuw tekenen: alleen de velden waar je niet aan kwam. */
const volg = () => { const d = topS(); if (d?.k !== 'profielBewerken') { if (!kiest) hertekenInstellingen() } else if (d.begin) volgProfiel(d); else keepTop() };
opProfiel(() => zodraLos(() => { overalBij(); volg() }));   // opgehaald, zelf gewijzigd, of op een ander toestel veranderd
const kijkt = () => inInstellingen() || topS()?.k === 'profielBewerken', weer = () => { if (kijkt()) herkans(() => zodraLos(volg)) };
opVoorgrond(() => { if (kijkt()) ververs(); weer() });   // terug in de app: misschien was je net op je andere toestel bezig
opOnline(weer);

/** Op de pagina 'Jouw code' gaat het oude woord over in het nieuwe: de code zelf, en wat de knop eronder zegt. */
const codeWoorden = () => [$('#panel .icode span'), $('#panel .irlink[data-act="profielCode"] span')];
function tekenCode(teken) { const erna = codeWoorden().map(el => onthoudWoord(el)); teken(); codeWoorden().forEach((el, i) => erna[i](el)) }
/** Een andere keuze: het rondje van een regel, of het vak in het oude scherm. → {was: de vorige knop, klaar: een belofte} */
const kies = knop => (knop.matches('[role="radio"]') ? kiesRij(knop) : { was: knop.parentElement.querySelector('.on'), klaar: kiesKnop(knop) });

registerActions({
  profielMaken: () => show({ k: 'profielMaken' }),
  profielBewerken: () => show({ k: 'profielBewerken' }),
  profielOpnieuw() { laadOpnieuw(volg); volg() },
  async profielOpslaan() {
    const d = topS(); if (!isFormulier(d) || d.bezig) return;
    const w = formulierWaarden(), begin = d.begin;   // zoals het formulier nu is: bij het tekenen neemt d.begin je nieuwste profiel over
    Object.assign(d, watGetypt(w, begin), { fout: null, deels: false, bezig: true }); teken();
    const r = d.k === 'profielMaken' ? await maak(w) : await bewaar(w, begin);
    if (r.deels) d.begin = beginVan(huidigProfiel());   // je naam en bio staan er al: die hoeven straks niet nog eens
    if (r.deels || (r.ok && !r.al)) await zetWoorden({ naam: w.weergavenaam }).catch(e => console.warn('Je naam op dit toestel bijwerken mislukt:', e));   // hier en op je account heet je hetzelfde
    if (topS() !== d) {   // intussen ging je terug. Dat het niet lukte moet je wel weten; lukte het, dan vroegen Vrienden en de quizpagina je er nog om
      d.bezig = false;
      if (r.fout) { feedback('fout'); toast(foutTekst(r.fout, r.deels)) } else { overalBij(); refreshSheet(); hertekenInstellingen() }
      return;
    }
    if (r.fout) { Object.assign(d, { fout: r.fout, deels: r.deels, bezig: false }); feedback('fout'); teken(); return }
    const tekst = r.al ? foutTekst('al-profiel') : t(d.k === 'profielMaken' ? 'mijnprofiel.gemaakt' : 'mijnprofiel.opgeslagen');
    if (!r.al && await zetKlaar(knop(), tekst)) zeg(tekst); else toast(tekst);
    if (topS() === d) back();   // je kunt intussen al zelf terug zijn gegaan
    overalBij();
  },
  profielDeel: () => eenKeer('profielDeel', async () => {
    const { code, fout } = await haalCode(); if (fout) { feedback('fout'); return toast(foutTekst(fout)) }
    const r = await shareText(t('mijnprofiel.deelTekst', { app: APP_NAME, code }), APP_NAME);
    if (r === 'gekopieerd') toast(t('mijnprofiel.codeGekopieerd'));
    else if (r === 'mislukt') toast(t('mijnprofiel.deelMislukt', { code }));
  }),
  async profielCode() {
    const d = topS(); if (!d) return;
    if (!zeker(d, 'codeBevestig')) return tekenCode(keepTop);
    d.codeBevestig = false;
    kiest = true; const r = await vernieuwCode(); kiest = false;
    const gezien = topS() === d && !!codeWoorden()[0]; tekenCode(hertekenInstellingen);
    if (r.fout) { feedback('fout'); toast(foutTekst(r.fout)) } else (gezien ? zeg : toast)(t('mijnprofiel.codeNieuw'));   // staat hij groot in beeld, dan zie je hem veranderen
  }
}, { account: 'profiel' });

let beurt = 0;
registerAttrs({
  async openbaar(b, e, v) {
    const mijn = ++beurt, { was, klaar } = kies(b); kiest = true;
    const [r] = await Promise.all([zetOpenbaar(v === '1'), klaar]);
    if (mijn !== beurt) return;   // je tikte intussen al op de andere
    kiest = false;
    if (r.fout) { if (was?.isConnected) kies(was); feedback('fout'); toast(foutTekst(r.fout)) }
    hertekenInstellingen();
  }
}, { account: 'profiel' });

// Typen in het formulier: onthouden (voor opnieuw tekenen) en de gebruikersnaam meteen laten controleren.
$('#panel').addEventListener('input', e => {
  const d = topS(), el = e.target; if (!isFormulier(d) || !el || !el.id) return;
  if (d.fout) { d.fout = null; zetFoutWeg() }   // die ging over wat er eerst stond
  if (el.id === 'pf-weergavenaam') d.weergave = el.value;
  else if (el.id === 'pf-bio') d.bio = el.value;
  else if (el.id === 'pf-gebruikersnaam') {
    d.naam = el.value;
    controleerNaam(el.value, status => { if (topS() === d) { d.naamStatus = status; zetNaamStatus(status) } });
  }
});
