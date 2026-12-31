// Een nieuwe groep maken, of iemand toevoegen aan een groep, en het menu van een groep. De leden: leden-screen.js. Alleen tekenen.
// 'nieuweGroep': {naam, leden: [id], groep: id (dan alleen toevoegen)}; 'groepMenu': {id, zeker, hernoem, naam}
import { esc } from '../../core/format.js';
import { $, zetHtml } from '../../core/dom.js';
import { openSheet } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { avatar, groepsTeken } from '../../ui/avatar.js';
import { button } from '../../ui/button.js';
import { kopBalk, sectieKop } from '../../ui/balk.js';
import { svg } from '../../ui/icon.js';
import { afRing, openRing, ringHtml } from '../../ui/beweeg/ring.js';
import { bron } from '../vrienden/bron.js';
import { ikPersoon } from '../vrienden/ik.js';
import { laadFout, standHtml } from '../vrienden/stand.js';
import { meldKnop } from '../melden/screen.js';
import { magMaken, NAAM_MAX } from './logic.js';
import { drawZonderGroep } from './weg-screen.js';
import { naamBij } from './zaal.js';

const tk = (k, v) => t('groepen.' + k, v);
const vink = aan => `<i class="gvink">${ringHtml({ maat: 28, dik: 2, af: aan })}</i>`;
/** Net aangevinkt of uitgezet: de ring loopt vol en krijgt een vinkje, of weer leeg. */
export function zetVink(rij, aan) { const ring = rij && $('.bw-ring', rij); if (ring) (aan ? afRing : openRing)(ring, { kort: true }) }
const naamVeld = (id, waarde) => `<input class="gnaam" id="${id}" type="text" maxlength="${NAAM_MAX}" placeholder="${tk('naam')}" aria-label="${tk('naam')}" value="${esc(waarde || '')}" autocomplete="off" enterkeyhint="done">`;
/** Wie je nu kunt kiezen: je vrienden, en als je iemand toevoegt alleen wie er nog niet in zit. */
export const kies = d => { const al = new Set(d.groep ? bron().groep(d.groep).groep?.leden.map(p => p.id) : []); return bron().vrienden().lijst.filter(p => !al.has(p.id)) };
const kan = d => (d.groep ? d.leden.length > 0 : magMaken(d.naam, d.leden));
/** Wie er nog bij kan; al = wie er een vinkje krijgt. Zijn je vrienden er nog niet, dan staat er waarom: anders lijkt het of je er geen hebt. */
function wieHtml(d, al = []) {
  const lijst = kies(d), rij = p => `<li><button class="nrij" role="checkbox" data-lid="${esc(p.id)}" aria-checked="${al.includes(p.id)}">${avatar(p.naam, p.id, { maat: 46 })}<span><b>${esc(p.naam)}</b></span>${vink(al.includes(p.id))}</button></li>`;
  if (lijst.length) return `<ul class="nlijst">${lijst.map(rij).join('')}</ul>`;
  return standHtml(bron().vrienden(), laadFout, 'vriendenOpnieuw') || `<p class="nleeg">${tk(d.groep ? 'iedereenErin' : 'geenVrienden')}</p>`;
}

function zaalHtml(d) {
  const alle = bron().vrienden().lijst, wie = [...(d.groep ? [] : [ikPersoon()]), ...d.leden.map(id => alle.find(p => p.id === id)).filter(Boolean)];
  return wie.map(p => `<span class="nst${p.jij && p.goud ? ' goud' : ''}" data-nst="${esc(p.id)}">${avatar(p.naam, p.id, { maat: 42, jij: p.jij })}<i>${esc(naamBij(p))}</i></span>`).join('') || '<span class="nst leeg"><i></i></span>';
}
/** Na een keuze of een letter: alleen het zaaltje, de vinkjes en de knop. */
export function zetNieuweGroep(d) {
  const z = $('#g-nieuwzaal'); if (!z) return;
  zetHtml(z, zaalHtml(d)); $('.gmaak').setAttribute('aria-disabled', String(!kan(d)));
  document.querySelectorAll('[data-lid]').forEach(b => {
    const aan = d.leden.includes(b.dataset.lid); if (b.getAttribute('aria-checked') === String(aan)) return;
    b.setAttribute('aria-checked', String(aan)); zetVink(b, aan);
  });
}
/** Je vrienden kwamen binnen, of er veranderde iets: alleen de lijst. Je naam en je keuzes blijven staan; de vinkjes komen er los bij, zodat een lijst met dezelfde mensen
 *  niet opnieuw getekend wordt. */
export function zetWie(d) { const el = $('#g-wie'); if (!el) return; zetHtml(el, wieHtml(d)); zetNieuweGroep(d) }
export function drawNieuweGroep(d) {
  const s = d.groep ? bron().groep(d.groep) : null; if (s && !s.groep) return drawZonderGroep(s);
  d.leden ??= [];
  openSheet(`${kopBalk({ titel: d.groep ? tk('erbij') : tk('nieuw'), rechts: `<button class="gmaak" data-act="groepMaak" aria-disabled="${!kan(d)}">${tk(d.groep ? 'toevoegen' : 'maken')}</button>` })}
    <div class="groep gnieuwvak">${d.groep ? '' : `<div class="gnaamvak">${naamVeld('g-naam', d.naam)}</div>`}<div class="gnieuwzaal" id="g-nieuwzaal" role="group" aria-live="polite" aria-label="${tk('inZaal')}">${zaalHtml(d)}</div>
    <div class="gkies">${d.groep ? '' : sectieKop(tk('erbij'))}<div id="g-wie">${wieHtml(d, d.leden)}</div></div></div>`, { kaal: true, tabs: true, smal: true });
}

const doeRij = (icoon, attr, tekst, rechts = '') => `<button class="nrij" ${attr}><span class="nteken">${svg(icoon, 2)}</span><span><b>${tekst}</b></span>${rechts}</button>`;
export function drawGroepMenu(d) {
  const s = bron().groep(d.id), g = s.groep; if (!g) return drawZonderGroep(s);
  openSheet(`${kopBalk({ teken: groepsTeken(g.leden, 44), titel: esc(maskeer(g.naam)), onder: tk('mensen', { n: g.leden.length }) })}<div class="kiesvak">
    ${d.hernoem ? `${naamVeld('g-hernoem', d.naam ?? g.naam)}<div class="acts">${button({ label: tk('bewaar'), act: 'groepHernoem', variant: 'pri' })}</div>` : ''}
    <div class="ndoen">${doeRij('sociaal', 'data-act="groepLeden"', tk('leden'), `<span class="naantal">${g.leden.length}</span>${svg('chev', 2.2)}`)}
      ${doeRij('groepplus', 'data-act="groepPlus"', tk('iemandErbij'))}${g.beheerder && !d.hernoem ? doeRij('pen', 'data-act="groepNaam"', tk('wijzig')) : ''}
      ${doeRij('quote', `data-act="groepDemp" role="switch" aria-checked="${!!g.gedempt}"`, tk('demp'), vink(g.gedempt))}</div>
    ${d.zeker ? `<p class="small">${tk('verlaatUitleg')}</p><div class="acts">${button({ label: tk('verlaatJa'), act: 'groepVerlaat', variant: 'dng' })}</div>` : `<div class="acts">${button({ label: tk('verlaat'), act: 'groepVerlaat', variant: 'dng' })}${bron().voorbeeld || g.mijnNaam ? '' : meldKnop({ soort: 'groep', doel: g.id, klasse: 'btn' })}</div>`}</div>`, { kaal: true, tabs: true, smal: true });
}
