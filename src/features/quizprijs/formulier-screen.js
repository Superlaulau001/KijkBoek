// Het venster 'quizKaartje': het kaartje groot, om in te vullen. desc: {id: het gesprek met Fillem, zeg: je wilde versturen (dan staat erbij wat er nog mist),
// stand: hoe het ervoor stond bij het tekenen, op: wanneer het in beeld kwam}. Alleen tekenen; wat je invult en of het verstuurd wordt: concept.js.
// Er verandert steeds maar een stukje (zetFormulier): zo houdt het tekstvak zijn cursor, en blijft de kalender van de iPhone open.
import { cap, esc } from '../../core/format.js';
import { $, zetHtml } from '../../core/dom.js';
import { keepTop, openSheet } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { button } from '../../ui/button.js';
import { kopBalk } from '../../ui/balk.js';
import { svg } from '../../ui/icon.js';
import { DAGDELEN, MAX_BIOSCOOP, conceptVan, dagMis, mist, verzending } from './concept.js';
import { foutTekst } from './fouten.js';
import { affiche, lijn, titel } from './kaart-screen.js';
import { dagVoluit, filmTitel, houdBij, kaartStand } from './logic.js';

const tp = (k, v) => t('quizprijs.' + k, v);
const vraag = k => `<span class="qpvraag">${tp('vraag.' + k)}</span>`;
const beeld = id => (id ? affiche(id) : `<span class="po qpleeg">${svg('plus', 2.2)}</span>`);

/** Maakt het hele stuk tot knop, ook de affiche ernaast. Met een toetsenbord staat hier de rand omheen. */
const vlak = '<i class="qpvlak" aria-hidden="true"></i>';
const filmHtml = c => `${beeld(c.filmId)}<div><button data-qp-film="1">${c.filmId ? vraag('film') + titel(filmTitel(c.filmId)) : titel(tp('vraag.film'))}${vlak}</button><p>${tp('wat')}</p></div>`;
const tweedeHtml = c => `${beeld(c.film2Id)}<button data-qp-film="2"${c.film2Id ? '' : ' class="qpnog"'}>${vraag('film2')}<b>${c.film2Id ? esc(filmTitel(c.film2Id)) : tp('tweedeMag')}</b>${vlak}</button>${c.film2Id
  ? `<button class="qpweg" data-act="qpTweedeWeg" aria-label="${esc(tp('tweedeWeg', { t: filmTitel(c.film2Id) }))}">${svg('x', 2.2)}</button>` : ''}`;
const delenHtml = c => DAGDELEN.map(d => `<button data-qp-deel="${d}" aria-pressed="${c.dagdeel === d}">${tp('dagdeel.' + d)}</button>`).join('');
/** Een dag die niet kan, met erbij welke wel kan. Pas als je klaar bent met kiezen: een iPhone zet er soms vandaag al in zodra de kalender opengaat. */
const dagFout = (d, c, p) => { const m = !d.zeg && document.activeElement?.id === 'qp-dag' ? '' : dagMis(c.dag, p); return m && tp('dagfout.' + m, { d: dagVoluit(m === 'vroeg' ? p.eersteDag : p.laatsteDag) }) };
function strookHtml({ bezig, fout }, zeg, mis) {
  if (bezig) return `<b>${tp('bezig')}</b>`;
  const onder = fout ? foutTekst(fout) : !mis ? tp('vast') : zeg ? tp('mist.' + mis) : ''; return `<b>${tp('verstuur')}</b>${onder ? `<small>${onder}</small>` : ''}`;
}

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
  : `<p class="qpzin"${stand === 'fout' ? ' role="alert"' : ''}>${stand === 'fout' ? tp('laadfout.' + (fout === 'offline' ? 'offline' : 'anders')) : foutTekst({ voorbij: 'te-laat', weg: 'niet-gevonden' }[stand] || 'al-ingevuld')}</p>${stand === 'fout' ? button({ label: tp('opnieuw'), act: 'qpHaal' }) : ''}`);

/** Bijwerken wat er veranderde. Vraagt ook of alles nog klopt: je kunt er lang mee bezig zijn, of er pas de volgende dag mee verdergaan. */
export function zetFormulier(d) {
  const hoe = verzending(d.id); if (!hoe.bezig) houdBij(d.id);   // tijdens het versturen niet: dat antwoord kan al oud zijn als het komt
  const s = kaartStand(d.id); if (s.stand !== d.stand) return keepTop();
  if (s.stand !== 'invullen') return;
  const c = conceptVan(d.id), mis = mist(c, s.prijs), dagNee = dagFout(d, c, s.prijs), veld = $('#qp-bioscoop'), dag = $('#qp-dag');
  zetHtml($('#qp-film'), filmHtml(c)); zetHtml($('#qp-tweede'), tweedeHtml(c)); zetHtml($('#qp-delen'), delenHtml(c));
  zetHtml($('#qp-dagtekst'), c.dag ? cap(dagVoluit(c.dag)) : tp('kiesDag')); $('#qp-r-dag').classList.toggle('qpnog', !c.dag);
  for (const [grens, op] of [['min', s.prijs.eersteDag], ['max', s.prijs.laatsteDag]]) if (dag[grens] !== op) dag[grens] = op;   // schuift elke nacht een dag op
  zetHtml($('#qp-dagfout'), dagNee); dag.setAttribute('aria-invalid', String(!!dagNee));
  for (const [id, wat] of [['film', ['film']], ['r-bioscoop', ['bioscoop']], ['r-dag', ['dag', 'vroeg', 'ver']], ['r-dagdeel', ['dagdeel']]]) $('#qp-' + id).classList.toggle('qpmis', !!d.zeg && wat.includes(mis));
  $('#panel .qpgroot .qpboven').inert = hoe.bezig;   // wat je nu nog zou veranderen, gaat niet meer mee
  const knop = $('#qp-stuur'), html = strookHtml(hoe, d.zeg, mis); knop.setAttribute('aria-busy', String(hoe.bezig));
  if (zetHtml(knop, html) && (hoe.fout || d.zeg)) $('#qp-status').textContent = knop.querySelector('small')?.textContent || '';
  veld.style.height = ''; veld.style.height = veld.scrollHeight + 'px';   // groeit mee: je ziet altijd alles wat je verstuurt
}
/** Naar wat er nog mist, als dat niet in beeld is. */
export const toonMis = () => $('#panel .qpmis')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });

export function drawKaartje(d) {
  const s = kaartStand(d.id); d.stand = s.stand;
  openSheet(`${kopBalk({ titel: tp('titel') })}${s.stand === 'invullen' ? invullen(conceptVan(d.id), s.prijs) : anders(s)}`, { kaal: true, smal: true });
  zetFormulier(d); d.op = performance.now();
}
