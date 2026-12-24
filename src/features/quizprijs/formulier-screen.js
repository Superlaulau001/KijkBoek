// Het venster 'quizKaartje': het kaartje groot, om in te vullen. desc: {id: het gesprek met Fillem, zeg: je wilde versturen (dan staat erbij wat er nog mist),
// fout: waarom versturen niet lukte, bezig, stand: hoe het ervoor stond bij het tekenen}. Alleen tekenen; wat je invult: concept.js.
// Er verandert steeds maar een stukje (zetFormulier): zo houdt het tekstvak zijn cursor, en blijft de kalender van de iPhone open.
import { cap, esc } from '../../core/format.js';
import { $, zetHtml } from '../../core/dom.js';
import { keepTop, openSheet } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { button } from '../../ui/button.js';
import { kopBalk } from '../../ui/balk.js';
import { svg } from '../../ui/icon.js';
import { bigPoster } from '../film/parts.js';
import { breedte } from '../start/vel.js';
import { DAGDELEN, MAX_BIOSCOOP, conceptVan, dagMis, mist } from './concept.js';
import { foutTekst } from './fouten.js';
import { lijn } from './kaart-screen.js';
import { dagVoluit, filmTitel, houdBij, kaartStand } from './logic.js';

const tp = (k, v) => t('quizprijs.' + k, v);
const vraag = k => `<span class="qpvraag">${tp('vraag.' + k)}</span>`;
const affiche = id => (id ? bigPoster(id, filmTitel(id)) : `<span class="po qpleeg">${svg('plus', 2.2)}</span>`);
/** Een titel in grote letters. Een lange titel staat kleiner, en zijn langste woord (--b: hoe breed dat is, in keer de lettergrootte) past altijd op één regel. */
const groot = s => `<b style="--b:${Math.max(...s.split(/[\s-]+/).map(breedte)).toFixed(1)}"${s.length > 32 ? ' class="qplang"' : ''}>${esc(s)}</b>`;

/** Maakt het hele stuk tot knop, ook de affiche ernaast. Met een toetsenbord staat hier de rand omheen. */
const vlak = '<i class="qpvlak" aria-hidden="true"></i>';
const filmHtml = c => `${affiche(c.filmId)}<div><button data-qp-film="1">${c.filmId ? vraag('film') + groot(filmTitel(c.filmId)) : groot(tp('vraag.film'))}${vlak}</button><p>${tp('wat')}</p></div>`;
const tweedeHtml = c => `${affiche(c.film2Id)}<button data-qp-film="2">${vraag('film2')}<b>${c.film2Id ? esc(filmTitel(c.film2Id)) : tp('tweede')}</b>${vlak}</button>${c.film2Id
  ? `<button class="qpweg" data-act="qpTweedeWeg" aria-label="${esc(tp('tweedeWeg', { t: filmTitel(c.film2Id) }))}">${svg('x', 2.2)}</button>` : ''}`;
const delenHtml = c => DAGDELEN.map(d => `<button data-qp-deel="${d}" aria-pressed="${c.dagdeel === d}">${tp('dagdeel.' + d)}</button>`).join('');
/** Een dag die niet kan, met erbij welke wel kan. Pas als je klaar bent met kiezen: een iPhone zet er soms vandaag al in zodra de kalender opengaat. */
const dagFout = (d, c, p) => { const m = !d.zeg && document.activeElement?.id === 'qp-dag' ? '' : dagMis(c.dag, p); return m && tp('dagfout.' + m, { d: dagVoluit(m === 'vroeg' ? p.eersteDag : p.laatsteDag) }) };
const strookHtml = (d, mis) => { const onder = d.fout ? foutTekst(d.fout) : !mis ? tp('vast') : d.zeg ? tp('mist.' + mis) : ''; return `<b>${tp(d.bezig ? 'bezig' : 'verstuur')}</b>${onder ? `<small>${onder}</small>` : ''}` };

const invullen = (c, p) => `<div class="qpk qpgroot"><div class="qpboven">
  <div class="qpfilm" id="qp-film">${filmHtml(c)}</div>
  <label class="qpregel" id="qp-r-bioscoop">${vraag('bioscoop')}<textarea id="qp-bioscoop" rows="1" maxlength="${MAX_BIOSCOOP}" placeholder="${tp('plaats')}" enterkeyhint="done" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false">${esc(c.bioscoop)}</textarea></label>
  <div class="qpregel" id="qp-r-dag"><label for="qp-dag">${vraag('dag')}</label><b id="qp-dagtekst" aria-hidden="true"></b>${svg('cal', 1.9)}<input type="date" id="qp-dag" min="${p.eersteDag}" max="${p.laatsteDag}" value="${c.dag}" aria-describedby="qp-dagfout"></div>
  <p class="qpfout" id="qp-dagfout" role="alert"></p>
  <fieldset id="qp-r-dagdeel"><legend>${vraag('dagdeel')}</legend><div id="qp-delen">${delenHtml(c)}</div></fieldset>
  <div class="qptweede" id="qp-tweede">${tweedeHtml(c)}</div>
</div>${lijn}<button class="qpstrook qpknop" id="qp-stuur" data-act="qpStuur"></button></div><p class="vo" id="qp-status" role="status"></p>`;
/** Er valt niets (meer) in te vullen. */
const anders = ({ stand, fout }) => (stand === 'laden' ? `<p class="qpzin" role="status">${t('ui.laden')}</p>`
  : `<p class="qpzin">${stand === 'fout' ? tp('laadfout.' + (fout === 'offline' ? 'offline' : 'anders')) : foutTekst({ voorbij: 'te-laat', weg: 'niet-gevonden' }[stand] || 'al-ingevuld')}</p>${stand === 'fout' ? button({ label: tp('opnieuw'), act: 'qpHaal' }) : ''}`);

/** Bijwerken wat er veranderde. */
export function zetFormulier(d) {
  const s = kaartStand(d.id); if (s.stand !== d.stand) return keepTop();
  if (s.stand !== 'invullen') return;
  const c = conceptVan(d.id), mis = mist(c, s.prijs), dagNee = dagFout(d, c, s.prijs), veld = $('#qp-bioscoop');
  zetHtml($('#qp-film'), filmHtml(c)); zetHtml($('#qp-tweede'), tweedeHtml(c)); zetHtml($('#qp-delen'), delenHtml(c));
  zetHtml($('#qp-dagtekst'), c.dag ? cap(dagVoluit(c.dag)) : tp('kiesDag')); $('#qp-r-dag').classList.toggle('qpnog', !c.dag);
  zetHtml($('#qp-dagfout'), dagNee); $('#qp-dag').setAttribute('aria-invalid', String(!!dagNee));
  for (const [id, wat] of [['film', ['film']], ['r-bioscoop', ['bioscoop']], ['r-dag', ['dag', 'vroeg', 'ver']], ['r-dagdeel', ['dagdeel']]]) $('#qp-' + id).classList.toggle('qpmis', !!d.zeg && wat.includes(mis));
  $('#panel .qpgroot .qpboven').inert = !!d.bezig;   // wat je nu nog zou veranderen, gaat niet meer mee
  const knop = $('#qp-stuur'), html = strookHtml(d, mis); knop.setAttribute('aria-busy', String(!!d.bezig));
  if (zetHtml(knop, html) && (d.fout || d.zeg)) $('#qp-status').textContent = knop.querySelector('small')?.textContent || '';
  veld.style.height = ''; veld.style.height = veld.scrollHeight + 'px';   // groeit mee: je ziet altijd alles wat je verstuurt
}
/** Naar wat er nog mist, als dat niet in beeld is. */
export const toonMis = () => $('#panel .qpmis')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });

export function drawKaartje(d) {
  houdBij(d.id); const s = kaartStand(d.id); d.stand = s.stand;
  openSheet(`${kopBalk({ titel: tp('titel') })}${s.stand === 'invullen' ? invullen(conceptVan(d.id), s.prijs) : anders(s)}`, { kaal: true, smal: true });
  zetFormulier(d);
}
