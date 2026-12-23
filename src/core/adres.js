// De adressen in de browser (alleen de website): elk scherm zijn eigen adres, en de terugknop van de browser doet hetzelfde als terug in de
// app. De app is de baas: er gaat een venster open of dicht, of je kiest een andere tab, en daarna zetten we de geschiedenis van de browser
// goed. Alleen bij de terugknop, verversen en een link is het andersom. Het rekenwerk (welk adres, welke stap) staat in adressen.js.
//
// Sluit je iets, dan gaan we terug in de geschiedenis in plaats van er een regel bij te zetten. Zo groeit hij niet, en brengt de terugknop
// je niet weer in iets dat je net sloot. Is er niets om naar terug te gaan (je kwam binnen via een link), dan komt er wel een regel bij.
// In de iOS-app is er geen adresbalk en geen terugknop: daar doet dit bestand alleen de eerste render().
import { APP_NAME } from '../app.config.js';
import { flags } from '../flags.js';
import { isNative } from './platform.js';
import { $, stopScroll } from './dom.js';
import { t } from './i18n/index.js';
import { getTab, lagen, opNavigatie, registerSheet, sheetAdressen } from './router.js';
import { S, render, goTab, markStale, onRender } from './shell.js';
import { onShow, onSheetClose, closeSheet, stapel, zetStapel } from './sheets.js';
import { herstelRijen, standVan } from './tabstand.js';
import { onMetaChange } from './tmdb/meta.js';
import { store } from './store/index.js';
import { onthoudenAccount } from './auth/index.js';
import { opPoort, poortOpen } from './sessie.js';
import { hervatBezoek, isBezoeker } from './bezoek.js';
import { opAchtergrond } from './levensloop.js';
import { opKomtTerug } from './rust.js';
import { registerActions } from './actions.js';
import { openOnbekend } from '../ui/onbekend.js';
import { FILTER, ONBEKEND, EERSTE_TAB, adresVan, adresVanKnop, echt, isLos, laagVan, plekVan, sleutel, sleutels, stapVoor, titelVan, vraagtAccount } from './adressen.js';

const AANKOMST_MS = 1000, SCHRIJF_MS = 400, ONTHOUD = 60;
let hier = null;                       // waar de browser staat: {n, van, plek, rij, y, wie}. n en van: zie stapVoor; wie: van wie die plek is
let doel = null;                       // we vroegen de browser terug te gaan; tot hij er is wachten we: {n, t}
let straks = null;                     // een plek voor na het inloggen
let gepland = false, schrijfT = 0, geschreven = '';
let y = 0, paneelY = 0, paneelVan = null, rol = 0;   // hoe ver de tab en het venster nu gescrold zijn, en welk venster dat was; rol: zie naarHoogte
const geheugen = new Map();            // regel → {vensters, y}: de vensters zelf, met wat je er invulde en hoe ver je was

const gelijk = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), kopie = o => (o ? JSON.parse(JSON.stringify(o)) : null);
/** Van wie een regel is, als getal. Logt er iemand anders in, dan telt van een oude regel alleen nog het adres. */
const wie = () => { let h = 0; for (const c of onthoudenAccount()?.id || '') h = (h * 31 + c.charCodeAt(0)) | 0; return h };
const losOpen = poort => [...lagen()].filter(([, l]) => !!l.poort === poort && l.open()).map(([naam]) => naam);

/** Waar de app nu is. */
function appPlek() {
  const a = getTab(S.tab)?.adres, stand = kopie(a?.stand?.neem());
  return { ...echt(S.tab, S[a?.veld]), stand, lagen: [...(stand ? [FILTER] : []), ...stapel().map(laagVan), ...losOpen(false)] };
}
/** Idem, maar met het inlogscherm ervoor blijft de plek waar je heen wilde het adres. */
function nu() {
  if (!straks && !poortOpen()) return appPlek();
  const p = straks || appPlek(); return { ...p, lagen: [...p.lagen, ...losOpen(true)] };
}

/* ---- van de app naar de browser ---- */
function schrijf(hoe = 'replaceState') {
  clearTimeout(schrijfT); const top = geheugen.get(hier.n)?.vensters.at(-1);
  const staat = { fillem: 1, wie: hier.wie, n: hier.n, van: hier.van, plek: hier.plek, y: hier.y || 0, sc: top?.sc || 0 }, adres = adresVan(hier.plek), tekst = JSON.stringify([staat, adres]);
  if (hoe === 'replaceState' && tekst === geschreven) return;
  try { history[hoe](staat, '', adres); geschreven = tekst }
  catch (e) {   // te veel wijzigingen achter elkaar (Safari: 100 per halve minuut): dan klopt het adres even niet, de app wel
    console.warn('Adres bijwerken mislukt:', e); if (hoe === 'pushState') { hier.n--; hier.van = hier.van.map(() => -1) }   // die regel is er niet
  }
}
/** Hoe ver je hier gescrold was, voordat we verder gaan. */
function onthoudPlek() { hier.y = y; const g = geheugen.get(hier.n), top = g?.vensters.at(-1); if (top && top === paneelVan) top.sc = paneelY; if (g) g.y = y }
/** Er kwamen gegevens binnen. Zei het scherm 'Deze pagina bestaat niet' en is hij er nu wel (een film die je zelf toevoegde, op een nieuw apparaat), dan gaat hij alsnog open. */
function bijGegevens() {
  const alle = stapel(), top = alle.at(-1), nieuw = top?.k === ONBEKEND && !poortOpen() && vensters(plekVan(top.pad)).at(-1);
  if (nieuw && nieuw.k !== ONBEKEND) zetStapel([...alle.slice(0, -1), nieuw], { stil: true }); else toonTitel();
}
function toonTitel() { const titel = poortOpen() ? '' : titelVan(hier.plek, stapel()); document.title = titel ? `${titel} – ${APP_NAME}` : APP_NAME }

/** Er veranderde iets in de app: zodra alles getekend is de geschiedenis goed zetten (één keer, ook bij meer stappen tegelijk). */
function bij() { if (hier && !gepland) { gepland = true; queueMicrotask(() => { gepland = false; zet() }) } }

function zet() {
  if (doel) return;   // eerst aankomen, dan verder (opPop)
  if (!poortOpen() && (!flags.accounts || onthoudenAccount() || isBezoeker())) {
    if (hier.wie && hier.wie !== wie()) { hier = regel(null, hier.n); straks &&= hier.plek }   // iemand anders dan eerst: alleen het adres telt nog
    hier.wie = wie();
    if (straks) {   // ingelogd, of verder zonder account: naar de plek van eerst. Is daar een account voor nodig, dan blijf je zonder gewoon waar je bent
      const p = straks, rond = isBezoeker(); straks = null; if (!rond) geheugen.clear();
      if (!rond || !vraagtAccount(p)) pasToe(p, { terug: rond });
    }
  }
  const plek = nu(), rij = sleutels(plek), s = stapVoor({ n: hier.n, van: hier.van, oud: hier.rij, nieuw: rij, los: isLos(hier.plek.lagen.at(-1)) });
  if (s.doe === 'ga') {
    onthoudPlek(); doel = { n: hier.n + s.stap, t: setTimeout(nietAangekomen, AANKOMST_MS) };
    return history.go(s.stap);
  }
  if (s.doe === 'niets') { if (!gelijk(plek.stand, hier.plek.stand)) { hier.plek = plek; clearTimeout(schrijfT); schrijfT = setTimeout(schrijf, SCHRIJF_MS) } }   // je typt een zoekwoord
  else {
    const erbij = s.doe === 'duw'; onthoudPlek(); rol++;
    if (erbij) { schrijf(); for (const n of geheugen.keys()) if (n > hier.n) geheugen.delete(n) }
    hier = { n: hier.n + erbij, van: s.van, plek, rij, y: rij[0] === hier.rij[0] ? y : 0, wie: hier.wie };
    bewaarVensters(); schrijf(erbij ? 'pushState' : 'replaceState');
  }
  bewaarVensters(); toonTitel();
}
function bewaarVensters() {
  geheugen.set(hier.n, { ...geheugen.get(hier.n), vensters: poortOpen() ? [] : stapel() });
  if (geheugen.size > ONTHOUD) geheugen.delete(Math.min(...geheugen.keys()));
}
/** De browser ging niet terug (er zat bijvoorbeeld een regel van een kader tussen): dan een nieuwe regel. */
function nietAangekomen() { doel = null; hier.van = hier.van.map(() => -1); zet() }

/* ---- van de browser naar de app ---- */
/** De vensters van een plek: die we nog hebben, anders nieuw. Kan er een niet terugkomen (een korte vraag, na verversen), dan stopt de rij daar. */
function vensters(p, bewaard, terug) {
  const uit = [], open = stapel();
  for (const l of p.lagen) {
    if (typeof l === 'string') continue;
    const a = sheetAdressen().get(l.k), i = uit.length, zelfde = d => d && sleutel(laagVan(d)) === sleutel(l) && !a?.weg?.(d);
    const d = ((terug || a) && [bewaard?.[i], open[i]].find(zelfde)) || (a && (a.van ? a.van(l.id) : { k: l.k }));
    if (!d) { if (a?.pad) uit.push({ k: ONBEKEND, pad: adresVan({ lagen: [l] }) }); break }   // een id dat niet kan
    uit.push(d);
  }
  return uit;
}

/** De app op een plek zetten. y en sc: hoe ver je daar was. terug = via de terugknop. stil = geen animatie: de browser liet de beweging zelf al zien, of de pagina begint hier. */
function pasToe(p, { bewaard, y: hoogte = 0, sc = 0, terug = false, stil = false, eerste = false } = {}) {
  const { tab, deel } = echt(p.tab, p.deel), a = getTab(tab).adres, anders = S.tab !== tab || (a?.veld && S[a.veld] !== deel) || !gelijk(a?.stand?.neem(), p.stand);
  rol++; document.documentElement.classList.toggle('direct', stil); if (stil) setTimeout(() => document.documentElement.classList.remove('direct'), 400);
  if (anders || eerste) {
    S.tab = tab; if (a?.veld) S[a.veld] = deel; if (anders) a?.stand?.zet(kopie(p.stand));
    markStale(tab); render(eerste);
    naarHoogte($('#scroller'), hoogte); herstelRijen(standVan(tab), $('#v-' + tab));
  }
  for (const [naam, l] of lagen()) if (!l.poort && l.open() && !p.lagen.includes(naam)) l.sluit();
  const nieuw = vensters(p, bewaard, terug), was = stapel(), top = nieuw.at(-1);
  if (nieuw.length === was.length && nieuw.every((d, i) => d === was[i])) return;
  if (top && top.sc == null && sc) top.sc = sc;
  try { zetStapel(nieuw, { stil }) } catch (e) { console.error('Venster tekenen mislukt:', e); zetStapel([]) }
  if (top?.sc) naarHoogte($('#panel'), top.sc);
}
/** Naar een scrollplek die er misschien nog niet is: lange lijsten komen in blokken, en teksten soms later. Doe je zelf iets, dan stopt het. */
function naarHoogte(el, hoogte) {
  stopScroll(el, hoogte); let keer = 40; const nr = rol;
  requestAnimationFrame(function stap() { if (nr === rol && keer-- > 0 && el.scrollTop < hoogte - 1) { el.scrollTop = hoogte; requestAnimationFrame(stap) } });
}

function opPop(e) {
  const eigen = doel; clearTimeout(doel?.t); doel = null;
  const vorige = hier.n, s = e.state?.fillem === 1 ? e.state : { n: hier.n + 1, van: null }; if (!eigen) onthoudPlek();
  hier = regel(s);
  if (!(eigen && eigen.n === hier.n)) {
    for (const [naam, l] of lagen()) if (l.poort && l.open() && !hier.plek.lagen.includes(naam)) l.sluit();
    if (poortOpen()) straks = zonderPoort(hier.plek);
    else { straks = null; const g = geheugen.get(hier.n); pasToe(hier.plek, { bewaard: g?.vensters, y: g?.y ?? s.y, sc: s.sc, terug: hier.n < vorige, stil: !!e.hasUAVisualTransition }) }
  }
  geschreven = ''; zet();   // kon er iets niet terugkomen, dan zet dit het recht
}
/** Wat de browser onthield, of (nieuw, of van een ander account) wat er in het adres staat. wie = 0: je keek toen rond zonder account, en dat telt gewoon mee. */
function regel(s, n = s?.n || 0) {
  const mijn = s?.fillem === 1 && (!s.wie || s.wie === wie()), plek = mijn ? s.plek : plekVan(location.pathname);
  return { n, van: mijn ? s.van : plek.lagen.map(() => -1), plek, rij: sleutels(plek), y: mijn ? s.y : 0, wie: mijn ? s.wie : wie() };
}
const zonderPoort = p => ({ ...p, lagen: p.lagen.filter(l => !lagen().get(l)?.poort) });

/* ---- een nieuw tabblad ---- */
/** Cmd-klik (Windows: Ctrl), Shift-klik of het middelste muisknopje op een film, een maker of een tab: openen in een nieuw tabblad. */
function nieuwTabblad(e) {
  const midden = e.type !== 'click'; if (midden ? e.button !== 1 : !(e.metaKey || e.ctrlKey || e.shiftKey)) return;
  const b = e.target.closest?.('button,[data-act]'), adres = b && adresVanKnop(b.dataset); if (!adres) return;
  e.preventDefault(); if (e.type === 'mousedown') return;   // Windows: niet gaan scrollen met het middelste knopje
  e.stopPropagation();
  const a = Object.assign(document.createElement('a'), { href: adres, target: '_blank', rel: 'noopener' });
  a.dispatchEvent(new window.MouseEvent('click', { cancelable: true, view: window, metaKey: e.metaKey, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, button: midden ? 1 : 0 }));
}

registerSheet(ONBEKEND, openOnbekend, { id: d => d.pad, van: pad => ({ k: ONBEKEND, pad }), titel: () => t('ui.geenPaginaKop'), los: true });
registerActions({ naarStart() { closeSheet(); if (S.tab !== EERSTE_TAB) goTab(EERSTE_TAB) } });

// Vóór de poort er staat (main.js laadt dit bestand vóór de features). Werd je uitgelogd terwijl je bezig was, dan kom je na het inloggen
// terug waar je was; logde je zelf uit, dan niet. De vensters zelf vergeten we: die horen bij dit account. Kijk je rond zonder account (scherm), dan
// blijven ze: misschien kom je zo weer terug. Log je dan in, dan sluit features/account alles en komt het hier vers terug, met jouw films.
opPoort(({ bewust, scherm } = {}) => { if (!hier) return; straks = bewust ? null : straks || appPlek(); if (!scherm) geheugen.clear() });

/** Het eerste scherm: op de website dat van het adres (na verversen precies waar je was), in de iOS-app Start. */
export function eersteScherm() {
  if (isNative() || !flags.adressen) { hervatBezoek(); return render() }
  history.scrollRestoration = 'manual';
  const s = history.state; hier = regel(s);
  // niet ingelogd en ook niet aan het rondkijken: eerst de inlogpoort. Een link naar iets dat zonder account mag, gaat meteen open
  if (flags.accounts && !onthoudenAccount() && !hervatBezoek(location.pathname !== '/' && !vraagtAccount(hier.plek))) { straks = zonderPoort(hier.plek); render() }
  else pasToe(hier.plek, { y: hier.y, sc: s?.sc, eerste: true, stil: true });
  opNavigatie(bij); onRender(bij); onShow(bij); onSheetClose(bij); opKomtTerug(() => stapel().every(d => sheetAdressen().has(d.k)));
  onMetaChange(toonTitel); store.subscribe(bijGegevens);   // de titel van een film komt soms pas later
  opAchtergrond(() => { onthoudPlek(); schrijf() });      // ook bij verversen: dan staat straks alles weer op dezelfde hoogte
  addEventListener('popstate', opPop);
  addEventListener('scroll', e => { if (e.target.id === 'scroller') y = e.target.scrollTop; else if (e.target.id === 'panel') { paneelY = e.target.scrollTop; paneelVan = stapel().at(-1) } }, { capture: true, passive: true });
  for (const soort of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(soort, () => { rol++ }, { capture: true, passive: true });
  for (const soort of ['click', 'auxclick', 'mousedown']) addEventListener(soort, nieuwTabblad, true);
  schrijf(); zet();
}
