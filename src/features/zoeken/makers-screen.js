// Regisseurs, acteurs en studio's zoeken, onder de derde knop (waar.js). Nog niets getypt: een paar bekende studio's. Een tik op iemand opent zijn pagina,
// een tik op een studio laat de films van die studio zien (als filter: actions.js). Alleen tekenen: wat er gevonden is weet makers-logic.js.
import { esc } from '../../core/format.js';
import { S } from '../../core/shell.js';
import { landKort, lijstTekst, t } from '../../core/i18n/index.js';
import { avatar } from '../../ui/avatar.js';
import { sectieKop } from '../../ui/balk.js';
import { svg } from '../../ui/icon.js';
import { skeletRijen } from '../../ui/skelet.js';
import { pimg } from '../film/parts.js';
import { makerStand } from './makers-logic.js';
import { bedoeldeStudios } from './makers.js';
import { markeer } from './markeer.js';
import { melding } from './melding.js';
import { STUDIOS } from './snelkeuzes.js';

const tw = k => t('zoeken.waar.' + k);
const rij = (attr, beeld, naam, onder) => `<li><button class="zrij maker" ${attr}>${beeld}<span class="t"><b>${markeer(naam, S.q)}</b><small>${esc(onder)}</small></span></button></li>`;
/** 'maakte Maanpost en Dubbel zes'. Kennen we geen films van iemand, dan alleen wat hij doet. */
const watDeed = m => (m.films.length ? t('zoeken.maker.' + m.soort, { films: lijstTekst(m.films) }) : t(m.soort === 'regie' ? 'zoeken.regisseur' : 'film.acteur'));
/** Een regisseur of acteur; ook onder de films (screen.js). */
export const makerRij = m => rij(`data-person="${m.id}" data-pname="${esc(m.naam)}"${m.foto ? ` data-pfoto="${esc(m.foto)}"` : ''}`, m.foto ? `<span class="zfoto">${pimg(m.foto, 'w185')}</span>` : avatar(m.naam, m.id, { maat: 46 }), m.naam, watDeed(m));
const studioKnop = (id, naam) => `data-studio="${id}|${esc(naam)}"`;
const studioRij = s => rij(studioKnop(s.id, s.naam), `<span class="zfoto vak">${svg('klapper', 1.7)}</span>`, s.naam, [tw('studio'), landKort(s.land)].filter(Boolean).join(', '));

const lijst = rijen => `<ul class="zlijst">${rijen.join('')}</ul>`;
/** De studio die je vast bedoelt, de mensen, en dan de andere studio's. Altijd met een kop: zo verspringt er niets als er tijdens het typen een groep bij komt. */
function groepen(z) {
  const [vast, rest] = z.mensen.length ? bedoeldeStudios(z.studios, S.q) : [z.studios, []];
  return [['studios', vast.map(studioRij)], ['mensen', z.mensen.map(makerRij)], [vast.length ? 'meerStudios' : 'studios', rest.map(studioRij)]].filter(([, r]) => r.length).map(([k, r]) => sectieKop(tw(k)) + lijst(r)).join('');
}
const niets = () => `<div class="zniets"><p>${t('zoeken.nietsGevondenKort')}<br><span>${t('zoeken.nietsGevondenUitleg')}</span></p></div>`;
const begin = () => `<p class="nleeg">${tw('naam')}</p>${sectieKop(tw('bekend'))}<div class="zchips">${STUDIOS.map(([naam, id]) => `<button ${studioKnop(id, naam)}>${esc(naam)}</button>`).join('')}</div>`;

/** Wat er onder het veld komt. → {html, bezig: er wordt nog gezocht, zeg: voor VoiceOver} */
export function makersUit() {
  if (!S.q.trim()) return { html: `<div class="zmakers">${begin()}</div>`, zeg: '' };
  const z = makerStand(S.q), n = z.mensen.length + z.studios.length, wel = groepen(z), uit = (onder, zeg) => ({ html: `<div class="zmakers">${wel}${onder}</div>`, bezig: !z.klaar, zeg });
  if (!z.klaar) return uit(n ? '' : `<div class="zlaadt">${skeletRijen(6)}</div>`, '');
  const mis = z.offline ? 'zoeken.geenInternet' : z.uit ? 'zoeken.sleutelWerktNiet' : z.fout ? 'zoeken.zoekFout' : '';
  if (mis) return uit(melding(t(mis), z.fout && 'zoekopnieuw'), t(mis));
  if (z.kort) return uit(n ? '' : `<p class="nleeg">${tw('naam')}</p>`, n ? t('zoeken.gevonden', { n }) : tw('naam'));
  return uit(n ? '' : niets(), n ? t('zoeken.gevonden', { n }) : t('zoeken.nietsGevondenKort'));
}
