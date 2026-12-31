// Je filmpas in Instellingen: de pagina achter je naam (/instellingen/filmpas). Je ziet je pas en kunt hem veranderen en delen. Heb je er nog geen, dan maak je hem hier
// (vorm.js). In de lijst staat geen regel: je naam bovenaan opent hem (features/profiel/kop.js). Alleen tekenen; wat de knoppen doen staat in actions.js.
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { doeKnop } from '../../ui/doeknop.js';
import { instelLijn, instelRij, instelStand } from '../../ui/instelrij.js';
import { kleurKeuze, pas } from '../../ui/pas.js';
import { hertekenInstellingen } from '../instellingen/open.js';
import { profielStand } from '../mijnprofiel/logic.js';
import { zonderProfiel } from '../mijnprofiel/screen.js';
import { mijnFoto } from '../profiel/mij-logic.js';
import { deelRij, openPas } from './klaar.js';
import { mijnKleur } from './logic.js';
import { pasWacht } from './maken.js';
import { nogOpenbaar, pasStand } from './stand.js';
import { vormHtml, vormKlaar, vormTitel } from './vorm.js';

const tp = (k, v) => t('filmpas.' + k, v);
/** Staat het formulier er? Ook zolang de app je pas aan het maken is: dan is er al wel een profiel, maar nog niet alles wat je koos staat erop. */
const metVorm = d => !!d.bezig || ['maken', 'naam'].includes(pasStand());

function kaart() {
  const mis = nogOpenbaar() ? tp('pagina.nogOpen') : profielStand().stand === 'fout' ? tp('pagina.geenInternet') : '';
  return `<div class="fpkaart">${openPas()}${kleurKeuze(mijnKleur())}<p class="iuitleg fpzin">${tp('pagina.films')}${mis ? ` <span role="status">${esc(mis)}</span>` : ''}</p>${instelLijn}
    ${deelRij()}${instelRij({ icoon: 'pen', tekst: tp('pagina.naam'), attr: 'data-act="profielBewerken"' })}</div>`;
}
/** Je account is er, alleen je pas nog niet. Zolang de app het probeert blijft deze pagina staan, ook als je pas er intussen al is: hij klapt pas open als alles klaar is. */
function onderweg(d) {
  const w = d.w = pasWacht() || d.w; return `<div class="fppas">${pas({ naam: w.naam, gebruikersnaam: w.gebruikersnaam, kleur: w.kleur, open: w.openbaar, foto: mijnFoto() })}</div>
    <div class="fpwacht">${instelStand({ titel: tp('wacht.titel'), regels: [tp('wacht.uitleg')] })}${doeKnop({ tekst: tp(d.probeert ? 'wacht.bezig' : 'wacht.nu'), stand: d.probeert ? 'bezig' : 'rust', act: 'pasNu' })}</div>`;
}
function pagina(d) {
  if (metVorm(d)) return vormHtml(d); const stand = pasStand(); d.nu = d.vorm = null;
  return d.probeert || stand === 'wacht' ? onderweg(d) : stand === 'ok' ? kaart() : zonderProfiel(profielStand(), hertekenInstellingen, 'iuitleg');
}
export const pasRegel = { id: 'filmpas', plek: 1, account: 'profiel', teZien: () => false, naam: d => (d && metVorm(d) ? vormTitel(d) : t('ui.pas.naam')), pagina, na: vormKlaar };
