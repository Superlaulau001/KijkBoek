// De quizpagina: bovenaan het doek en jouw stoel, dan hoe het ervoor staat en de knop, en daarna rustig de week en de uitleg. Alleen tekenen: wat er wanneer
// staat bepaalt pagina.js, en delen.js zorgt dat er niets verspringt als de pagina wordt bijgewerkt.
import { filmOf } from '../../core/films.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { isNative } from '../../core/platform.js';
import { button } from '../../ui/button.js';
import { svg } from '../../ui/icon.js';
import { afficheKnop } from '../film/parts.js';
import { goudenStoel } from '../groepen/zaal.js';
import { GOUD_MIN, goudVooraf } from '../import/goud.js';
import { standHtml, laadFout } from '../vrienden/stand.js';
import { afspraakVan } from './agenda.js';
import { bron } from './bron.js';
import { klokVak, tekenDelen, vakVan } from './delen.js';
import { voorbeeldBalk, zetBalk } from './demo/balk.js';
import { herinner } from './herinner.js';
import { kijkMee } from './leven.js';
import { beeldVan } from './logic.js';
import { paginaVan } from './pagina.js';
import { mijnPlek, topVijf, vorige } from './uitslag-screen.js';
import { IEMAND, doek, mijnStoel, puntenDoek, stoel } from './zaal.js';

const tk = (k, v) => t('quiz.pagina.' + k, v);
const knopHtml = (k, pri = k.pri) => button({ label: k.label, act: k.act, variant: pri ? 'pri' : '' });
const zinnen = (l, soort = '') => l.map(r => `<p${soort && ` class="${soort}"`}>${r}</p>`).join('');

/** Wat er op het doek staat, per soort (pagina.js, doekVan). Heeft het gordijn geen kop, dan hangt het er omdat er niets klaarstaat. */
const DOEK = {
  licht: p => doek(`<h2>${p.win}</h2><p>${p.doel}</p>`),
  gordijn: ({ stand: s }) => doek(s.tot ? `<h2 class="qaftel">${s.kop} ${klokVak(s.tot)}</h2>` : `<h2>${s.kop || s.regels[0].replace(/\.$/, '')}</h2>`, 'dicht'),
  zwart: ({ stand: s }) => (s.punten ? puntenDoek(s.punten) : doek(`<h2>${s.kop}</h2>${zinnen(s.regels.slice(0, -1))}`, 'zwart')),   // de laatste regel staat onder je stoel
  winst: ({ prijs, opDoek, uitslag }) => doek(opDoek ? `<h2>${prijs.kop}</h2><p>${prijs.regel}</p>` : `<h2>${tk('kaart.gewonnen')}</h2><p>${uitslag.punten}</p>`, 'qwinst'),
  lijst: p => `<h2 class="vo">${tk('kop.top5')}</h2>${topVijf(p.uitslag)}`
};
/** De voorste rij: jouw stoel in het midden, in het licht. Hij loopt aan twee kanten door tot buiten beeld. Wie er zijn, zitten zo dicht mogelijk bij jou. */
export function rij({ ik, vol, buren }) {
  const naast = i => stoel('uit', buren > i ? IEMAND : '');
  return `<div class="qrij" aria-hidden="true">${[6, 4, 2, 0].map(naast).join('')}${ik ? mijnStoel() : stoel('licht', vol ? IEMAND : '')}${[1, 3, 5, 7].map(naast).join('')}</div>`;
}

/** Hoe het ervoor staat, onder je stoel. Wat al op het doek staat, komt hier niet nog een keer. */
function stand(p) {
  const s = p.stand, vak = (html, soort = '') => (html ? `<section class="qstand${soort}">${html}</section>` : '');
  if (p.doek === 'winst' && p.mee) return '';
  if (p.doek === 'lijst') return vak(mijnPlek(p.uitslag) + zinnen(s.regels), ' qlinks');
  if (s.reden) return vak(zinnen(s.regels.map(esc)), ' qlinks');
  if (s.teWeinig) return vak((s.kop ? `<h2>${s.kop}</h2>` : '') + tekort(s));
  const kop = p.doek === 'licht' ? s.kop : '', regels = p.doek === 'zwart' ? s.regels.slice(-1) : p.doek === 'gordijn' && !s.kop ? [] : s.regels;
  if (kop) return vak(`<h2>${kop}</h2>${zinnen(regels)}${s.stoelen ? zinnen([s.stoelen.tekst], 'qzacht') : ''}`);
  return vak(zinnen([s.stoelen?.tekst, ...regels].filter(Boolean), 'qhoe'));
}
/** Nog te weinig films: hoeveel je er zag, met een lijn die volloopt. */
const tekort = ({ regels: [zin, ...rest], teWeinig: { gezien, nodig } }) => `<p class="qfilmzin">${zin.replace('. ', '.<br>')}</p>
  <div class="qlijn" aria-hidden="true"><i style="width:${Math.min(100, 100 * gezien / nodig)}%"></i></div>${zinnen(rest, 'qzacht')}`;
/** Een gouden stoel krijg je voor importeren, niet voor snel raten: daarom onder die knop. */
const goud = () => (goudVooraf() ? `<div class="goudvak">${goudenStoel()}<p>${t('import.goud', { n: GOUD_MIN })}</p></div>` : '');

/** Onder de knop, zacht: tot wanneer het kan, en je weer afmelden. Dat vraagt een tweede tik; de uitleg komt eronder, dan blijft de knop waar je vinger is. */
function onder({ stand: s, ook }, d) {
  const regels = zinnen([...s.onder, ook].filter(Boolean)), af = s.stil; if (!af) return regels;
  if (!d.afmelden) return `${regels}<button class="linkbtn" data-act="${af.act}">${af.label}</button>`;
  return `${regels}<button class="linkbtn" data-act="${af.act}" aria-describedby="qzeker">${tk('afmelden.ja')}</button><p id="qzeker">${af.uitleg || tk('afmelden.uitleg')}</p>`;
}
/** Een waarschuwing als je je weer kunt opgeven: in de app een schakelaar, op de website iets voor in je agenda. Niet voor wie nooit mee kan doen. */
function herinnering(b) {
  if (!b.speler) return '';
  if (herinner.kan()) {
    return `<button class="qregel" role="switch" aria-checked="false" data-act="quizHerinner"><span>${tk('knop.herinner')}</span><i class="qschuif"></i></button>`;
  }
  const a = !isNative() && afspraakVan(b); return a ? regel(tk('knop.' + a.knop), 'quizAgenda', 'cal') : '';
}
/** Een rij met een pijltje als je ergens heen gaat. Voor je agenda haal je een bestand op: dan staat er een kalender. */
const regel = (tekst, act, icoon = 'chev') => `<button class="qregel" data-act="${act}"><span>${tekst}</span>${svg(icoon, 2)}</button>`;

const films = l => `<h2>${tk('kop.films')}</h2><div class="qfilms">${l.map(id => afficheKnop(id, filmOf(id).t)).join('')}</div>`;
/** De week in drie kolommen: dag, tijd en wat. In het wit: waar we nu zijn, en de quiz zelf. Een schermlezer krijgt elke regel in één keer. */
const dagRij = (r, i) => `<li${r.nu || i === 2 ? ' class="wit"' : ''}${r.nu ? ' aria-current="step"' : ''}><span class="vo">${r.voluit} ${r.klok}, ${r.wat}</span>
  <b aria-hidden="true">${r.dag}</b><p aria-hidden="true"><i>${r.klok}</i><span>${r.wat}</span></p></li>`;
const week = l => `<h2 id="qweek">${tk('kop.week')}</h2>
  <ol class="qweek${l[0].nu ? ' tot' : ''}" role="list" aria-labelledby="qweek">${l.map(dagRij).join('')}</ol>`;
/** Oefenen staat er altijd in, en gaat met een klasse uit zolang het niet kan (soortVan): zo verandert dit vak nooit, en blijft de tekst staan terwijl je leest. */
const uitleg = p => `<h2>${tk('kop.uitleg')}</h2>${zinnen(p.uitleg)}${button({ label: tk('knop.oefen'), act: 'quizOefen', variant: 'qoefen' })}`;

/** Alle delen van de pagina. Er staat nooit meer dan één knop in de accentkleur. */
function delen(p, b, d) {
  const s = p.stand, won = p.doek === 'winst', { kop, regel: zin, knop: prijs } = p.prijs || {}, klok = herinnering(b);
  // won je net, dan is het kaartje de hoofdknop, en staan de top 5 en de knop naar de chat eronder
  const top5 = won && p.mee ? `<h2 class="vo">${tk('kop.top5')}</h2>${topVijf(p.uitslag)}${zinnen(s.regels)}${s.knoppen.map(k => knopHtml(k, !p.opDoek)).join('')}` : '';
  return {
    prijs: prijs && !p.opDoek ? `<section class="qprijs"><h2>${kop}</h2><p>${zin}</p>${knopHtml(prijs, false)}</section>` : '',
    doek: DOEK[p.doek](p), rij: p.rij ? rij(p.rij) : '', stand: stand(p), knop: won ? (p.opDoek ? knopHtml(prijs, true) : '') : s.knoppen.map(k => knopHtml(k)).join(''),
    goud: s.teWeinig ? goud() : '', onder: onder(p, d), hier: s.herinner ? klok : '', films: p.films ? films(p.films) : '',
    uitslag: top5 || (p.uitslag && !p.mee ? vorige(p.uitslag) : ''),
    week: p.week ? week(p.week) : '', uitleg: uitleg(p), agenda: s.herinner ? '' : klok, regels: regel(t('quiz.regels'), 'quizRegels')
  };
}

// zat: de quiz waar je op je stoel zat toen de pagina voor het laatst werd getekend. '' = je stoel was leeg, null = dat was nog niet te zien (laden, geen internet)
let zat = null, komt = 0;   // komt: je hoofd komt nu omhoog
/** druk: de quiz is bezig, dus oefenen kan niet. kort en later zijn voor een groot scherm: er is geen week en geen uitslag, of je won een vorige quiz. */
const soortVan = p => [p.doek === 'lijst' ? 'lijst' : 'qzaal ' + p.doek, !p.oefenen && 'druk', !p.week && !p.uitslag && 'kort', p.doek === 'winst' && !p.mee && 'later'].filter(Boolean).join(' ');
/** d = {bezig, afmelden} (meedoen.js) */
export function drawQuiz(d) {
  kijkMee();
  const nu = bron().nu(), b = beeldVan(bron().stand(), nu), p = b.stand === 'ok' && paginaVan(b, nu, { web: !isNative() }), balk = bron().voorbeeld ? voorbeeldBalk() : '';
  const bij = tekenDelen(d, p ? { titel: p.mee && p.doek !== 'licht' ? p.naam : t('quiz.naam'), soort: soortVan(p), bezig: d.bezig, delen: { ...delen(p, b, d), balk } }
    : { titel: t('quiz.naam'), delen: { leeg: standHtml(b, laadFout, 'quizOpnieuw') || `<p class="vstand">${tk('geenQuiz')}</p>`, balk } });
  const zit = !p ? null : p.mee && p.rij?.ik ? p.q.id : ''; if (bij && zit && zat === '') gaZitten(d);
  zat = zit; zetSchuif(); zetBalk();
}
/** Je doet net mee: jouw hoofd komt één keer achter de leuning omhoog. De klasse staat op het vak, dus een volgende keer tekenen begint de beweging niet opnieuw. */
function gaZitten(d) {
  const vak = vakVan('rij'); vak.classList.add('qkomt'); clearTimeout(komt); komt = setTimeout(() => vak.classList.remove('qkomt'), 1500);
  const eerst = d.focus; if (eerst) d.focus = () => eerst() || naarStand();   // de knop 'Doe mee' is weg: VoiceOver gaat verder bij 'Je doet mee'
}
function naarStand() { const h = vakVan('stand')?.querySelector('h2'); if (!h) return false; h.tabIndex = -1; h.focus({ preventScroll: true }); return true }
/** De schakelaar staat los van de html: zo schuift het bolletje opzij, in plaats van dat de knop onder je vinger wordt vervangen. */
function zetSchuif() {
  for (const naam of ['hier', 'agenda']) vakVan(naam)?.querySelector('[role="switch"]')?.setAttribute('aria-checked', String(!!herinner.staat().opgeven));
}
