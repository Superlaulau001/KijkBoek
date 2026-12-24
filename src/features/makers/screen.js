// Makers op Ontdek: het blok in Instellingen, de lijst, en kiezen wie er maker van de week is. Het invullen staat in formulier.js, de foto en het
// plaatsen in plaatsen.js. Alleen tekenen; wat de knoppen doen staat in index.js.
import { flags } from '../../flags.js';
import { esc, fmtDag } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { openSheet, topS, keepTop } from '../../core/sheets.js';
import { zodraLos } from '../../core/vinger.js';
import { button } from '../../ui/button.js';
import { sectieKop } from '../../ui/balk.js';
import { openScherm } from '../../ui/scherm.js';
import { MIN_MAKERS } from '../ontdek/echt-bron.js';
import { magHier, stand, half, weken, dezeWeek, opOntdek, heeftWeek, beeldVan } from './logic.js';

export const tk = (k, v) => t('makers.' + k, v);
const FOUTEN = ['geen-toegang', 'offline', 'server', 'niet-beschikbaar', 'te-groot', 'bezig', 'toestemming', 'leeftijd', 'minuten', 'link', 'vraag'];
export const foutTekst = f => tk('fout.' + (FOUTEN.includes(f) ? f : 'anders'));
export const naam = m => [m.voornaam, m.achternaam].map(x => x.trim()).filter(Boolean).join(' ');
const hertekenBlok = () => { if (topS()?.k === 'settings') keepTop() };
/** De lijst opnieuw tekenen als hij boven staat. */
export const hertekenLijst = () => { if (topS()?.k === 'makers') zodraLos(() => topS()?.k === 'makers' && keepTop()) };

/** Het blok in Instellingen (slot 'acties'): niets als je geen beheerder bent. */
export const makersBlok = () => (!magHier(hertekenBlok) ? '' : `${sectieKop(tk('titel'))}<p class="small">${tk('blokUitleg')}</p><div class="acts">${button({ label: tk('open'), act: 'mkrOpen' })}</div>`);

const portret = m => { const url = beeldVan(m, 'foto_klein') || beeldVan(m, 'foto'); return url ? `<img src="${url}" alt="" loading="lazy">` : '<i></i>' };
const rij = m => `<button class="mkrrij" data-mkr-maker="${esc(m.id)}">${portret(m)}<span><b>${esc(naam(m))}</b><span class="zacht">${esc(m.film?.titel ? tk(m.opOntdek ? 'filmOp' : 'filmNiet', { titel: m.film.titel }) : tk('nietOp'))}</span></span></button>`;
export const weekNaam = maandag => (maandag === dezeWeek() ? tk('dezeWeek') : tk('maandag', { dag: fmtDag(maandag) }));
function weekRij({ maandag, maker, blijft }) {
  const wie = maker ? esc(naam(maker)) + (maker.opOntdek ? '' : `<small>${tk('nogNietGeplaatst')}</small>`) : `<em>${tk('kies')}</em>${blijft ? `<small>${esc(tk('blijft', { naam: naam(blijft) }))}</small>` : ''}`;
  return `<button class="mkrweek" data-mkr-week="${maandag}"><span class="zacht">${weekNaam(maandag)}</span><b>${wie}</b></button>`;
}
/** Hoe ver je bent: hoeveel makers er zijn, en wat er nog moet voordat anderen de pagina zien. */
function uitleg() {
  const n = opOntdek().length; if (n < MIN_MAKERS) return tk(n ? 'klaar' : 'nul', { n, min: MIN_MAKERS });
  return !heeftWeek() ? tk('geenWeek') : tk(flags.ontdekNieuw ? 'genoeg' : 'genoegUit', { n });
}

/** Sheet 'makers': alle makers, en wie wanneer maker van de week is. */
export function drawMakers() {
  const s = stand(), h = half(), kop = { titel: tk('titel') };
  if (!s.makers) return openScherm(kop, s.fout ? `<p class="small" role="alert">${foutTekst(s.fout)}</p><div class="acts">${button({ label: tk('opnieuw'), act: 'mkrLaad' })}</div>` : `<p class="small" role="status">${tk('laden')}</p>`, { smal: true });
  openScherm(kop, `${s.fout ? `<p class="small" role="alert">${foutTekst(s.fout)}</p>` : ''}
    ${button({ label: h ? tk('verder', { naam: naam(h) || tk('nieuw') }) : tk('toevoegen'), act: 'mkrNieuw', variant: 'pri' })}<p class="small">${uitleg()}</p>
    ${s.makers.length ? `${sectieKop(tk('week'))}<div class="mkrlijst">${weken().map(weekRij).join('')}</div>${sectieKop(tk('alle'))}<div>${s.makers.map(rij).join('')}</div>` : ''}`, { smal: true });
}

/** Sheet 'makerKies': wie wordt maker van de week? desc: {maandag, bezig, fout}. Alleen wie op Ontdek staat kan het worden. */
export function drawMakerKies(desc) {
  const nu = stand().weken.find(w => w.maandag === desc.maandag)?.maker_id, keuzes = opOntdek(), uit = desc.bezig ? ' disabled' : '';
  openSheet(`<h3>${desc.maandag === dezeWeek() ? tk('weekDeze') : tk('weekVanaf', { dag: fmtDag(desc.maandag) })}</h3>${desc.fout ? `<p class="poort-fout" role="alert">${foutTekst(desc.fout)}</p>` : ''}
  ${keuzes.length ? keuzes.map(m => `<button class="mkrrij" data-mkr-kies="${esc(m.id)}" aria-pressed="${m.id === nu}"${uit}>${portret(m)}<span><b>${esc(naam(m))}</b>${m.id === nu ? `<span class="zacht">${tk('gekozen')}</span>` : ''}</span></button>`).join('') : `<p class="small">${tk('niemandKan')}</p>`}
  ${nu ? `<div class="acts"><button class="btn" data-act="mkrLeeg"${uit}>${tk('weekLeeg')}</button></div>` : ''}`);
}
