// De knoppen bij je filmpas: een film kiezen of weghalen, de kleur, je pas delen, en er een maken als je er nog geen hebt. De kleur en 'Wie ziet je films?' komen binnen
// via features/account/maken-actions.js, want op de inlogpoort staan dezelfde knoppen.
import { flags } from '../../flags.js';
import { eenKeer, registerActions, registerAttrs } from '../../core/actions.js';
import { $, vergeetHtml } from '../../core/dom.js';
import { feedback } from '../../core/feedback/index.js';
import { alsGebruikersnaam } from '../../core/gedeeld/naam.js';
import { metMuis } from '../../core/groot.js';
import { t } from '../../core/i18n/index.js';
import { opOnline, opVoorgrond } from '../../core/levensloop.js';
import { back, keepTop, show, topS } from '../../core/sheets.js';
import { markStale, render } from '../../core/shell.js';
import { toast, zeg } from '../../core/toast.js';
import { naarVeld } from '../../core/toetsenbord.js';
import { zodraLos } from '../../core/vinger.js';
import { onthoudPas } from '../../ui/beweeg/pas.js';
import { DUUR } from '../../ui/beweeg/stappen.js';
import { verschijn } from '../../ui/beweeg/teken.js';
import { onthoudDoe } from '../../ui/doeknop.js';
import { typSchoon, zetGoed } from '../../ui/invulveld.js';
import { zetPas } from '../../ui/pas.js';
import { eersteMist, andereNaam, VELD, zetGebruikersnaam, zetNaam } from '../account/maken-logic.js';
import { hertekenInstellingen } from '../instellingen/open.js';
import { foutTekst } from '../mijnprofiel/screen.js';
import { opnieuw, zoekTitel, zorgVoor } from '../zoeken/titels.js';
import { haalEraf, plekken, zetErop } from './films.js';
import { zetKeuze } from './films-screen.js';
import { zetKleur } from './logic.js';
import { maakAf } from './maken.js';
import { mijnKaart } from './stand.js';
import { kijkOfVrij, opVorm, zetNaamFout, zetVormBezig, zetVormMist } from './vorm.js';
import { zetWieUitleg } from './wie.js';

const tp = (k, v) => t('filmpas.' + k, v);
const kaart = () => $('#panel .pas');
/** De pagina met het formulier 'Maak je filmpas' (desc), als die nu open staat. */
const vorm = () => (topS()?.nu && $('#panel #fp') ? topS() : null);
/** De pas wordt een open pas: de pagina wordt opnieuw getekend, en de kaart klapt open. Wat eronder staat schuift mee. */
function klapOpen(teken) { const erna = onthoudPas(kaart()); teken(); erna(kaart(), document.querySelectorAll('#panel .fppas ~ *')) }

// ---------- je vier films ----------
/** Je favorieten staan ook op Profiel: die tab wordt straks opnieuw getekend. */
const veranderd = () => { feedback('lijst-gewijzigd'); markStale('profiel'); render(false) };
async function kies(id) {
  const d = topS(); if (d?.k !== 'pasFilm') return;
  const r = await zetErop(id); if (r === 'vol') return toast(t('film.favVol')); if (!r) return;
  veranderd(); if (topS() !== d) return;   // je ging intussen zelf al terug
  back(); verschijn($(`#panel [data-pas-film="${id}"]`), DUUR.terug);   // eerst schuift de pagina terug, dan zie je hem komen
}
async function weg(id) {
  const titel = await haalEraf(+id || id); if (!titel) return;
  veranderd(); keepTop(); verschijn($('#panel .pasfilms [data-act="pasKies"]')); toast(tp('geenFavoriet', { titel }));
}
const bij = d => () => zodraLos(() => { if (topS() === d) zetKeuze(d) }), zoekt = () => (topS()?.k === 'pasFilm' && topS().q ? topS() : null);
/** Weer internet, of terug in de app: wat toen niet lukte, gaat vanzelf nog eens. */
const alsnog = () => { const d = zoekt(); if (d) { zorgVoor(d.q, bij(d)); zetKeuze(d) } };

// ---------- je pas maken, als je er nog geen hebt ----------
/** Een andere kleur: op het formulier hoort die bij wat je invult, op je pas zelf bewaart de app hem meteen. */
export function kiestKleur(kleur) {
  const d = vorm(); if (d) { d.nu.kleur = kleur; return opVorm({ kleur }) }
  if (kaart()) { zetPas(kaart(), { kleur }); vergeetHtml($('#panel')) }   // los bijgewerkt: komt je oude kleur terug van een ander tabblad of toestel, dan tekent de pagina die opnieuw
  return zetKleur(kleur);
}
export function kiestWie(openbaar) { const d = vorm(); if (d) { d.nu.openbaar = openbaar; zetWieUitleg('fp-wie', openbaar); opVorm({ open: openbaar }) } }
const TYP = {
  naam(d, veld) {
    zetNaam(veld.value, d.nu); zetGoed(veld, VELD.naam.goed(d.nu.naam)); zetVormMist(d, 'naam'); opVorm({ naam: d.nu.naam, gebruikersnaam: d.nu.gebruikersnaam });
    const g = $('#fp-gebruikersnaam'); if (g.value !== d.nu.gebruikersnaam) { g.value = d.nu.gebruikersnaam; kijkOfVrij(d) }
  },
  gebruikersnaam(d, veld) { zetGebruikersnaam(typSchoon(veld, alsGebruikersnaam), d.nu); opVorm({ gebruikersnaam: d.nu.gebruikersnaam }); kijkOfVrij(d) }
};
/** Er mist nog iets, of deze naam mag niet: het veld zegt zelf wat, en je kunt het meteen invullen. */
function toonMist(naam) { feedback('fout'); const el = $('#fp-' + naam); naarVeld(el); zeg(el.getAttribute('aria-label')) }
async function maakPas(d) {
  if (d.bezig) return; const { naam, gebruikersnaam, kleur, openbaar } = d.nu, mist = eersteMist({ naam, gebruikersnaam });
  if (mist) { zetVormMist(d, ...mist, true); return toonMist(mist[0]) }
  document.activeElement?.blur(); zetVormBezig(d, true);
  const r = await maakAf({ naam: naam.trim(), gebruikersnaam, kleur, openbaar }), hier = topS() === d, mag = !andereNaam(r.fout);
  if (mag) markStale('profiel', 'sociaal');
  if (!hier) { d.bezig = false; hertekenInstellingen(); if (r.fout) { feedback('fout'); toast(foutTekst(r)) } return }   // intussen ging je terug. Wat ervan kwam moet je wel weten
  if (!mag) { zetVormBezig(d, false); zetNaamFout(d, r.fout); return toonMist(andereNaam(r.fout)) }
  d.bezig = false; klapOpen(keepTop); feedback(r.fout ? 'fout' : 'gelukt'); render(false);
}
/** 'Nu proberen': je pas staat nog niet op je account. */
async function nu() {
  const d = topS(); if (d?.probeert) return; const knop = () => $('#panel [data-act="pasNu"]'), teken = () => { const erna = onthoudDoe(knop()); keepTop(); erna(knop()) };
  d.probeert = true; teken(); const r = await maakAf(), hier = topS() === d; d.probeert = false;
  if (!hier) return hertekenInstellingen(); if (r.fout) { feedback('fout'); teken(); return toast(foutTekst(r)) }
  klapOpen(keepTop); feedback('gelukt');
}

registerActions({
  pasKies: () => show({ k: 'pasFilm' }),
  pasZoekWeer() { const d = zoekt(); if (d) opnieuw(d.q, bij(d)) },
  pasDeel: () => eenKeer('pasDeel', async () => {
    try { const { deelPas } = await import('./share.js'); await deelPas(mijnKaart(), plekken()) } catch (e) { console.warn('Je pas delen mislukt:', e); toast(t('lijsten.deelMislukt')) }
  }),
  pasNu: nu
}, { account: 'profiel' });
registerAttrs({ pasFilm: (b, e, v) => weg(v), pasNieuw: (b, e, v) => kies(+v) }, { account: 'profiel', perStuk: ['pasFilm'] });

if (flags.filmpas) {
  document.addEventListener('input', e => {
    const d = topS(), el = e.target; if (el?.id === 'fp-zoek' && d?.k === 'pasFilm') { d.q = el.value; zoekTitel(d.q, bij(d)); return zetKeuze(d) }
    if (vorm() && el.closest?.('#fp') && TYP[el.name]) TYP[el.name](d, el);
  });
  $('#panel').addEventListener('submit', e => { if (e.target.id !== 'fp') return; e.preventDefault(); if (vorm()) maakPas(vorm()) });
  // 'Volgende' op het toetsenbord: naar je gebruikersnaam. Daarna gaat het toetsenbord weg, want eronder kies je nog een kleur. Op een laptop is Enter gewoon versturen.
  $('#panel').addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.isComposing || !vorm() || !TYP[e.target.name]) return;
    if (e.target.name === 'naam') { e.preventDefault(); naarVeld($('#fp-gebruikersnaam')) } else if (!metMuis()) { e.preventDefault(); e.target.blur() }
  });
  opOnline(alsnog); opVoorgrond(alsnog);
}
