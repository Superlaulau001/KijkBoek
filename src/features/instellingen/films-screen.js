// 'Je films en gegevens': of alles op je account staat, films van Letterboxd halen, je gegevens downloaden, en opnieuw beginnen met het venster dat eerst
// vertelt wat er weggaat. Je account en de import zetten hun eigen regels erbij (registerSettingsPart). Alleen tekenen; de knoppen staan in actions.js.
import { lijstTekst, t } from '../../core/i18n/index.js';
import { openSheet } from '../../core/sheets.js';
import { instelLijn, instelRij, instelStand } from '../../ui/instelrij.js';
import { bevestigVenster } from '../../ui/bevestig.js';
import { bezigAttrs, overzicht, settingsParts, watLoopt } from './logic.js';
import { vanJou, watWeg } from './opnieuw.js';

const tk = (k, v) => t('instellingen.' + k, v);
/** '212 films, 340 keer gekeken, 58 films op je kijklijst en 14 lijsten.' Wat je niet hebt, staat er niet bij. Zette je alleen nog films op je pas: '4 favoriete films.' */
export function telling() {
  const o = overzicht(), delen = [['aantalFilms', o.gezien], ['telGekeken', o.logs], ['telKijklijst', o.watch], ['telLijsten', o.lijsten]].filter(([, n]) => n).map(([k, n]) => tk(k, { n }));
  return delen.length ? lijstTekst(delen) + '.' : o.favorieten ? tk('telFavorieten', { n: o.favorieten }) : tk('telLeeg');
}

const pagina = desc => `${settingsParts('stand', desc) || instelStand({ af: true, titel: tk('opDitToestel'), regels: [telling()] })}${instelLijn}
  ${settingsParts('films', desc)}${settingsParts('bewaren', desc)}${instelLijn}
  ${instelRij({ icoon: 'opnieuw', tekst: tk('opnieuwKop'), onder: tk('opnieuwOnder'), hoog: true, attr: 'data-act="opnieuwBeginnen"' })}`;
export const filmsRegel = { id: 'films', plek: 22, icoon: 'affiche', account: 'profiel', naam: () => tk('filmsKop'), waarde: () => tk('aantalFilms', { n: overzicht().gezien }), pagina };

/** 'Je account, je naam en je vrienden', of '' zonder account. */
export const vanJouTekst = () => lijstTekst(vanJou().map(k => tk('vanJou.' + k)));
/** Het venster 'Opnieuw beginnen?'. desc: {confirm: de vraag staat er} */
export function drawOpnieuw(desc) {
  const weg = watWeg(), jij = vanJouTekst();
  openSheet(bevestigVenster({
    titel: tk('opnieuwVraag'), weg: [weg.films ? tk('wegFilms', { n: weg.films }) : tk('wegGeenFilms'), weg.lijsten ? tk('wegLijsten', { n: weg.lijsten }) : tk('wegKijklijst'), ...(weg.makers ? [tk('wegMakers')] : [])],
    blijft: jij ? [jij] : [], uitleg: tk(jij ? 'opnieuwUitleg' : 'opnieuwUitlegHier'), eerst: settingsParts('bewaren', desc),
    knop: { tekst: tk('wissen'), act: 'wipe', gevraagd: desc.confirm, bezig: watLoopt() === 'wissen' && tk('wissenBezig'), attrs: bezigAttrs('wissen') }
  }));
}
