// Wie er aan een film meededen. Met een crewfoto zijn de gezichten knoppen: kies je er een, dan wordt de rest donkerder en staat eronder wie
// het is. Zonder foto een rijtje met hoofden. Gebruikt door de kleurbanen (makers.js) en de pagina van de maker (maker-screen.js).
import { esc, cap } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { sectieKop } from '../../ui/balk.js';
import { bezit } from './agenda.js';
import { filmBeeld } from './delen.js';
import { bron } from './bron.js';

// x en y = het midden van het gezicht, m = hoe breed het is; alles in procenten van de foto
const gezicht = p => `<button data-gezicht="${esc(p.id)}" aria-pressed="false" aria-label="${esc(p.naam)}" style="left:${+p.x}%;top:${+p.y}%;width:${+p.m}%"></button>`;
const hoofd = p => `<li><img src="${p.foto}" alt="" loading="lazy"><span><b>${esc(p.naam)}</b>${esc(p.wat)}</span></li>`;
/** Op een groot scherm staan de namen naast de foto; ook die kun je kiezen. */
const namen = m => `<ul class="mknamen">${m.crew.mensen.map(p => `<li><button data-gezicht="${esc(p.id)}" aria-pressed="false"><b>${esc(p.naam)}</b><span>${esc(p.wat)}</span></button></li>`).join('')}</ul>`;
const leeg = kop => `${kop ? '' : `<b>${t('ontdek.wieMee')}</b>`}<span>${t('ontdek.meeTik')}</span>`;

/** kop: met een eigen kop erboven (de pagina van de maker). In een kleurbaan staat de vraag al op de knop. */
export const crewDeel = (m, { kop = false } = {}) => !m.crew ? '' : `<div class="mkmee" data-crew-van="${esc(m.id)}"${kop ? ' data-met-kop' : ''}>${kop || !m.crew.foto ? sectieKop(t('ontdek.wieMee')) : ''}${m.crew.foto
  ? `<div class="mkgroep"><img src="${m.crew.foto}" alt="${esc(t('ontdek.meeFoto', { titel: m.film.titel }))}" loading="lazy"><span class="spot"></span>${m.crew.mensen.map(gezicht).join('')}</div>${kop ? namen(m) : ''}<div class="mkwie" aria-live="polite">${leeg(kop)}</div>`
  : `<ul class="mkhoofden">${m.crew.mensen.map(hoofd).join('')}</ul>`}</div>`;
/** Aan welke andere films de maker meewerkte. */
export const ookDeel = m => !m.ook?.length ? '' : `<div class="mkook">${sectieKop(t('ontdek.werkteOok', { naam: esc(m.voornaam) }))}<div class="hscroll">${m.ook.map(o =>
  `<div>${filmBeeld(o)}<b>${esc(o.titel)}</b><span class="zacht">${esc(o.wat)}</span></div>`).join('')}</div></div>`;

/** Het gezicht `id` op crewfoto `blok` kiezen; leeg = niemand. */
export function zetGezicht(blok, id) {
  const d = bron()?.haal(), m = blok && d && [d.week.maker, ...d.makers].find(x => x.id === blok.dataset.crewVan), foto = blok?.querySelector('.mkgroep'); if (!m?.crew || !foto) return;
  const p = m.crew.mensen.find(x => x.id === id); foto.classList.toggle('kiest', !!p);
  if (p) for (const [k, v] of [['--kx', p.x + '%'], ['--ky', p.y + '%'], ['--km', p.m]]) foto.style.setProperty(k, v);
  blok.querySelectorAll('[data-gezicht]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.gezicht === p?.id)));
  blok.querySelector('.mkwie').innerHTML = p ? `<b>${esc(p.naam)}</b><span>${esc(cap(p.wat))}.${p.zin ? ' ' + esc(p.zin) : ''}</span>` : leeg('metKop' in blok.dataset);
}
