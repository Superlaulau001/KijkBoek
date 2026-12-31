// Wat het account aan Instellingen toevoegt (features/instellingen/lijst.js): de regel 'Account' met zijn pagina, 'Uitloggen', op 'Je films en gegevens' of alles
// op je account staat en de knop om je gegevens te downloaden, en wat er bij 'Over Fillem' hoort. Alleen tekenen; wat de knoppen doen staat in instelling-actions.js.
import { flags } from '../../flags.js';
import { t } from '../../core/i18n/index.js';
import { openSheet } from '../../core/sheets.js';
import { CONTACT } from '../../app.config.js';
import { attrs, button } from '../../ui/button.js';
import { instelLink, instelRij, instelStand } from '../../ui/instelrij.js';
import { bevestigVenster } from '../../ui/bevestig.js';
import { bezigAttrs, watLoopt } from '../instellingen/logic.js';
import { telling, vanJouTekst } from '../instellingen/films-screen.js';
import { bestandKlaar, filmsBinnen, geweigerd, ingelogd, nietVerstuurd, nogOphalen, opTestproject, P, waaromWacht } from './logic.js';
import { syncStand, uitWaarschuwing } from './screen.js';

/* --- Je films en gegevens --- */
/** Staat alles op je account? Zo niet: wat er nog wacht en waarom, of wat de server blijvend weigert. Wacht er alleen iets anders dan je films (je foto, die de
 *  server nog niet aanneemt), dan staat er dat je films er wel zijn: anders denk je dat die weg zijn. */
export function standDeel(desc) {
  if (!ingelogd()) return '';
  P.syncStand = syncStand(); const n = nietVerstuurd(), g = geweigerd(), onderweg = nogOphalen();
  if (onderweg) return instelStand({ titel: t(`ui.onderweg.${onderweg}.titel`), regels: [t(`ui.onderweg.${onderweg}.uitleg`)] });
  if (!n) return instelStand({ af: true, titel: t('account.stand.veilig'), regels: [telling()] });
  if (filmsBinnen()) return instelStand({ af: true, titel: t('account.stand.films'), regels: [telling(), `${t('account.stand.wacht', { n })}. ${waaromWacht() || t('account.stand.wachtUitleg', { n })}`] });
  return instelStand({ titel: t('account.stand.wacht', { n }), regels: [g ? t('account.geweigerd', { n: g }) : waaromWacht() || t('account.stand.wachtUitleg', { n }), telling()] })
    + (g ? instelLink({ tekst: t(desc.geweigerdBevestig ? 'account.geweigerdBevestig' : 'account.geweigerdWeg', { n: g }), attr: 'data-act="geweigerdWeg"' }) : '');
}
/** Je gegevens downloaden: op de pagina een regel, in een venster dat iets wist een knop. Hij zegt zelf hoe ver het is. */
export function bewaarDeel(desc) {
  if (!ingelogd()) return '';
  const tekst = t('account.' + (watLoopt() === 'downloaden' ? 'loopt.downloaden' : P.bewaard ? 'bewaard' : bestandKlaar() ? 'downloadKlaar' : desc.over ? 'eerstDownloaden' : 'downloaden')), bezig = bezigAttrs('downloaden');
  return desc.over ? button({ label: tekst, act: 'mijnGegevens', attrs: bezig }) : instelRij({ icoon: 'download', tekst, pijl: false, attr: 'data-act="mijnGegevens"' + attrs(bezig) });
}

/* --- Account --- */
/** Je e-mailadres. Een lang adres past niet naast de naam van de regel, dus dat staat eronder. Veranderen kan pas als de mail met de code op de server staat. */
function emailRij() {
  const { email } = ingelogd(), lang = email.length > 22, kan = flags.adresWijzigen;
  return instelRij({ icoon: 'mail', tekst: t('account.veld.email'), onder: lang && email, waarde: !lang && email, hoog: lang, pijl: kan, ...(kan ? { attr: 'data-act="adresAnders"' } : { soort: 'div' }) });
}
const accountPagina = () => (!ingelogd() ? '' : `<div class="ivol"><div>${emailRij()}${instelRij({ icoon: 'sleutel', tekst: t('account.wijzig.wachtwoord'), attr: 'data-act="wachtwoordAnders"' })}
  ${opTestproject ? instelRij({ tekst: t('account.project'), waarde: t('account.testproject'), pijl: false, soort: 'div' }) : ''}</div>
  ${instelRij({ icoon: 'prullenbak', tekst: t('account.verwijderen'), onder: t('account.weg.onder'), hoog: true, rood: true, attr: 'data-act="accountWeg"' })}</div>`);
export const accountRegel = { id: 'account', plek: 23, icoon: 'sleutel', account: 'profiel', naam: () => t('account.blokKop'), waarde: () => ingelogd()?.email || '', teZien: ingelogd, pagina: accountPagina };

/** Het venster 'Account verwijderen?'. desc: {verwijderBevestig: de vraag staat er} */
export function drawAccountWeg(desc) {
  openSheet(bevestigVenster({
    titel: t('account.weg.vraag'), weg: [vanJouTekst(), t('account.weg.films')], uitleg: t('account.weg.uitleg'), eerst: bewaarDeel(desc),
    knop: { tekst: t('account.verwijderen'), act: 'accountVerwijderen', gevraagd: desc.verwijderBevestig, bezig: watLoopt() === 'verwijderen' && t('account.loopt.verwijderen'), attrs: bezigAttrs('verwijderen') }
  }));
}

/* --- Over Fillem --- */
/** Dezelfde drie als onderaan de welkomstpagina, ook voor wie rondkijkt zonder account (Apple wil dat ze na het inloggen te vinden zijn). */
export const overRijen = () => instelRij({ icoon: 'slot', tekst: t('welkom.privacy'), attr: 'data-act="poortPrivacy"' }) + instelRij({ icoon: 'log', tekst: t('welkom.voorwaarden'), attr: 'data-act="poortVoorwaarden"' })
  + instelRij({ icoon: 'quote', tekst: t('account.mailOns'), waarde: CONTACT, soort: 'a', attr: `href="mailto:${CONTACT}"` });

/* --- Uitloggen --- */
/** Hoeveel wijzigingen je kwijt bent als je nu uitlogt, zolang die waarschuwing er staat. Intussen toch verstuurd: niets meer om voor te waarschuwen. */
function kwijt(desc) { P.syncStand = syncStand(); const n = nietVerstuurd(); if (!n) desc.uitWaarschuwing = 0; return desc.uitWaarschuwing && n }
export const uitlogRegel = {
  id: 'uitloggen', plek: 31, icoon: 'uitloggen', account: 'profiel', teZien: ingelogd, rood: d => !!kwijt(d), attr: () => 'data-act="uitloggen"' + attrs(bezigAttrs('uitloggen')),
  naam: d => (watLoopt() === 'uitloggen' ? t('account.loopt.uitloggen') : t(kwijt(d) ? 'account.uitTochKnop' : 'account.uitloggen')), onder: d => (kwijt(d) ? uitWaarschuwing(kwijt(d)) : '')
};
