// Tekent het spelen van de filmquiz. (Eerste versie: alles werkt, maar het uiterlijk komt pas als de schetsen gekozen zijn.)
// bouw() maakt een heel deel nieuw: wachten, één vraag, klaar. werkBij() verandert daarbinnen alleen hoe het eruitziet. Zo blijft een antwoord dezelfde
// knop zolang een vraag er staat: vervang je hem onder een duim, dan telt de tik niet. De vakken met data-spel vult spelen.js met de tijd.
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { button } from '../../ui/button.js';
import { aantalVan } from './klok.js';
import { hoofd, wanneer } from './tijden.js';

/** Verandert dit, dan wordt de laag opnieuw opgebouwd. */
export const deelVan = s => (s.stop ? 'stop' : s.deel === 'voor' || s.deel === 'na' ? s.deel : `vraag${s.nr}${s.vraag ? '' : '-leeg'}`);

const SEC = '<b data-spel="volgende"></b>';
const kop = tekst => `<div class="qtop"><button class="iconbtn" data-act="quizSluit" aria-label="${t('quiz.spel.sluiten')}">${svg('x', 2.2)}</button><span class="qnr">${tekst}</span><span class="qpunten"></span></div>`;
const wacht = o => `${kop(t('quiz.naam'))}<div class="qmidden"><p>${t(o.oefenen ? 'quiz.spel.oefenBegint' : 'quiz.spel.begint')}</p><p class="qklok" data-spel="start" role="timer"></p><p class="qblijf">${t('quiz.spel.blijf')}</p></div>`;
const vraag = (s, o) => `${kop(t('quiz.spel.nr', { nr: s.nr, n: s.aantal }))}<div class="qtijd" aria-hidden="true"><i style="--over:${Math.round(o.tijdOver)}"></i><b data-spel="tijd"></b></div>
  <h2 class="qvraag" aria-live="assertive">${esc(s.vraag || '')}</h2>
  <div class="qantwoorden">${(s.antwoorden || []).map((a, i) => `<button class="qantw" data-quiz-kies="${i + 1}"><kbd aria-hidden="true">${i + 1}</kbd><span>${esc(a)}</span><i class="qteken" aria-hidden="true"></i></button>`).join('')}</div>
  <div class="qonder" aria-live="polite"></div>`;

function klaar(s, o) {
  if (o.oefenen) return `${kop(t('quiz.naam'))}<div class="qmidden"><h2>${t('quiz.spel.goedVan', { n: s.aantalGoed, van: s.aantal })}</h2><p>${t('quiz.spel.oefenKlaar')}</p><div class="acts">${button({ label: t('quiz.spel.nogEens'), act: 'quizOefen', variant: 'pri' })}${button({ label: t('quiz.spel.klaar'), act: 'quizSluit' })}</div></div>`;
  return `${kop(t('quiz.naam'))}<div class="qmidden"><h2 class="qtotaal"></h2><p class="qgoed"></p><p>${t('quiz.spel.uitslag', { w: hoofd(wanneer(o.quiz.uitslagOp, o.nu)) })}</p><div class="acts">${button({ label: t('quiz.spel.naarChat'), act: 'quizChat', variant: 'pri' })}</div></div>`;
}
/** Je kunt niet verder: afgezegd, verzet, uit de quiz gehaald, of hij is er niet meer. */
const gestopt = (s, o) => `${kop(t('quiz.naam'))}<div class="qmidden"><h2>${t('quiz.spel.stop.' + s.stop, { w: o.week ? wanneer(o.week.startOp, o.nu) : '' })}</h2>${s.stop === 'uitgesloten' && o.week?.uitgesloten ? `<p>${esc(o.week.uitgesloten)}</p>` : ''}
  <div class="acts">${button({ label: t('quiz.spel.sluiten'), act: 'quizSluit' })}</div></div>`;

export const bouw = (s, o) => (s.stop ? gestopt(s, o) : s.deel === 'voor' ? wacht(o) : s.deel === 'na' ? klaar(s, o) : vraag(s, o));

/** De regel onder de antwoorden. */
function onder(s, o) {
  if (o.sluitVraag) return `<p>${t('quiz.spel.wegVraag')}</p><div class="acts">${button({ label: t('quiz.spel.blijven'), act: 'quizBlijf' })}${button({ label: t('quiz.spel.tochWeg'), act: 'quizSluit', variant: 'ghost' })}</div>`;
  if (s.storing) return `<p>${t('quiz.spel.storing')}</p>`;
  const u = s.uitkomst, regels = [];
  if (s.weg) regels.push(t('quiz.spel.weg')); else if (s.mislukt) regels.push(t('quiz.spel.mislukt'));
  if (u) regels.push(u.geschrapt ? t('quiz.spel.geschrapt') : u.punten ? t('quiz.spel.erbij', { n: u.punten }) : '');
  if (s.deel === 'uitkomst') regels.push(s.nr < s.aantal ? t('quiz.spel.volgende', { nr: s.nr + 1, s: SEC }) : t('quiz.spel.laatste'));
  return regels.filter(Boolean).map(r => `<p>${r}</p>`).join('');
}

export function werkBij(el, s, o) {
  el.setAttribute('aria-label', t('quiz.naam')); el.dataset.deel = s.stop ? 'stop' : s.deel;
  const zet = (vak, html) => { const v = el.querySelector(vak); if (v && v.dataset.was !== html) { v.dataset.was = html; v.innerHTML = html } };
  if (s.stop) return;
  if (s.deel === 'na') {
    const p = o.week?.punten || { punten: s.totaal, goed: s.aantalGoed, van: aantalVan(o.quiz) };
    zet('.qtotaal', t('quiz.spel.punten', { n: p.punten })); zet('.qgoed', t('quiz.spel.goedVan', { n: p.goed, van: p.van })); return;
  }
  if (s.deel === 'voor') return;
  zet('.qpunten', t('quiz.spel.punten', { n: s.totaal })); zet('.qonder', onder(s, o));
  const vast = !!s.keuze || s.weg || s.deel !== 'vraag', goed = s.uitkomst && !s.uitkomst.geschrapt ? s.uitkomst.goed : null;
  el.querySelectorAll('.qantw').forEach((b, i) => {
    const nr = i + 1, mijn = s.keuze === nr;
    b.disabled = vast; b.classList.toggle('mijn', mijn); b.classList.toggle('goed', goed === nr); b.classList.toggle('mis', mijn && goed != null && goed !== nr);
    b.querySelector('.qteken').innerHTML = goed === nr ? svg('check', 2.4) : mijn && goed != null ? svg('x', 2.4) : '';
    b.setAttribute('aria-label', [`${nr}. ${s.antwoorden[i]}`, mijn && t('quiz.spel.jouw'), goed === nr && t('quiz.spel.goed')].filter(Boolean).join(', '));
  });
}
