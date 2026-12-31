// 'Maak je filmpas', op de pagina achter je naam in Instellingen: voor wie al een account heeft maar nog geen pas (een account van vóór de filmpas), en voor wie nog een
// andere naam moet kiezen. De pas vult zich terwijl je typt, net als bij een nieuw account. De app tekent de pagina opnieuw als er iets binnenkomt; dan geven we precies
// dezelfde html terug, zodat het veld, het toetsenbord en wat je typte blijven staan. Alleen tekenen en bijwerken; wat de knoppen doen staat in actions.js.
import { $ } from '../../core/dom.js';
import { alsGebruikersnaam, WEERGAVE_MAX } from '../../core/gedeeld/naam.js';
import { metMuis } from '../../core/groot.js';
import { t } from '../../core/i18n/index.js';
import { topS } from '../../core/sheets.js';
import { doeKnop, zetDoe } from '../../ui/doeknop.js';
import { invulVeld, zetGoed, zetVeldNaam } from '../../ui/invulveld.js';
import { kleurKeuze, pas, zetPas } from '../../ui/pas.js';
import { andereNaam, naamMist, VELD } from '../account/maken-logic.js';
import { controleerNaam } from '../mijnprofiel/logic.js';
import { mijnFoto, mijnNaam } from '../profiel/mij-logic.js';
import { mijnKleur } from './logic.js';
import { pasWacht } from './maken.js';
import { wieKeuze } from './wie.js';

const tm = (k, v) => t('filmpas.maak.' + k, v), ta = (k, v) => t('account.pas.' + k, v);
/** Moest je alleen nog een andere naam kiezen: welk veld is dat? ('naam', 'gebruikersnaam', of '') */
const anders = () => andereNaam(pasWacht()?.fout);

/** Wat er in het formulier staat (d.nu): wat je net typte, wat je bij je nieuwe account koos, of anders wat de app al van je weet. af = je maakt alleen nog af wat je al koos. */
function ingevuld(d) {
  if (d.nu) return d.nu; const w = anders() ? pasWacht() : null, naam = w?.naam ?? mijnNaam().slice(0, WEERGAVE_MAX);
  return (d.nu = { af: !!w, naam, gebruikersnaam: w?.gebruikersnaam ?? alsGebruikersnaam(naam), zelf: !!w, kleur: w?.kleur ?? mijnKleur(), openbaar: w?.openbaar ?? true });
}
export const vormTitel = d => tm(ingevuld(d).af ? 'af' : 'titel');
const VELDEN = {
  naam: { attrs: { autocomplete: 'name', autocapitalize: 'words', maxlength: WEERGAVE_MAX, enterkeyhint: 'next' } },
  gebruikersnaam: { voor: '@', attrs: { autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', enterkeyhint: 'done' } }
};
const veld = (naam, waarde) => { const { attrs, ...rest } = VELDEN[naam]; return invulVeld({ id: 'fp-' + naam, naam: ta('veld.' + naam), leeg: ta('leeg.' + naam), waarde, goed: naam === 'naam' && VELD.naam.goed(waarde), ...rest, attrs: { name: naam, spellcheck: 'false', ...attrs } }) };
export function vormHtml(d) {
  if (d.vorm && $('#panel #fp')) return d.vorm;
  const n = ingevuld(d); d.vers = true;
  return (d.vorm = `<form class="fpvorm" id="fp" novalidate><div class="fpvelden"><div class="fppas">${pas({ naam: n.naam, gebruikersnaam: n.gebruikersnaam, kleur: n.kleur, open: n.openbaar, foto: mijnFoto(), alleenBeeld: true })}</div>
    <p class="iuitleg">${n.af ? ta('uitleg.naam') : tm('uitleg')}</p>${veld('naam', n.naam)}${veld('gebruikersnaam', n.gebruikersnaam)}${kleurKeuze(n.kleur)}${wieKeuze('fp-wie', n.openbaar)}</div>${doeKnop({ tekst: vormTitel(d), stand: 'rust' })}</form>`);
}
/** Na het tekenen van een nieuw formulier: kan deze gebruikersnaam nog? Op een laptop kun je meteen typen. */
export function vormKlaar(d) {
  if (!d.vers || !$('#panel #fp')) return; d.vers = false;
  if (anders()) zetNaamFout(d, pasWacht().fout); else kijkOfVrij(d);
  if (metMuis()) (Object.keys(VELDEN).map(k => $('#fp-' + k)).find(i => !i.value) || $('#fp-naam')).focus({ preventScroll: true });
}

/* --- bijwerken terwijl je typt of kiest --- */
export const opVorm = wat => zetPas($('#panel .pas'), wat);
/** Wat er in dit veld nog mist ({k, n}, zie VELD in account/maken-logic.js) komt in de plaats van zijn naam. Niets = weer gewoon de naam. fout = je wilde al verder. */
export function zetVormMist(d, naam, mist, fout = false) { zetVeldNaam($('#fp-' + naam), ta('veld.' + naam), mist ? ta('mist.' + mist.k, { n: mist.n, naam: d.nu.gebruikersnaam }) : '', fout) }
/** Deze naam mag niet, of is al van een ander. */
export function zetNaamFout(d, fout) { const naam = andereNaam(fout); zetVormMist(d, naam, { k: { 'naam-bezet': 'bezet', weergavenaam: 'naamNiet' }[fout] || 'magNiet' }, true); return naam }
/** Is deze gebruikersnaam nog vrij? Dat weet alleen de server. */
export function kijkOfVrij(d) {
  controleerNaam(d.nu.gebruikersnaam, status => {
    const el = $('#panel #fp-gebruikersnaam'); if (!el || topS() !== d || d.bezig) return;
    const mist = naamMist(status); zetGoed(el, status === 'ok'); zetVormMist(d, 'gebruikersnaam', mist, !!mist && status !== 'bezig');
  });
}
/** De knop vertelt wat er loopt. Zolang verandert er niets aan het formulier. */
export function zetVormBezig(d, aan) {
  const k = $('#panel #fp .doe'); d.bezig = aan; if (!k) return;
  k.disabled = aan; k.setAttribute('aria-busy', aan); $('#fp .fpvelden').inert = aan; return zetDoe(k, aan ? tm('bezig') : vormTitel(d), aan ? 'bezig' : 'rust');
}
