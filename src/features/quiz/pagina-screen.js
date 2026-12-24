// De quizpagina. (Eerste versie: alles staat er en werkt, maar het uiterlijk komt pas als de schetsen gekozen zijn.) Wat er wanneer staat, bepaalt pagina.js.
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { isNative } from '../../core/platform.js';
import { avatar } from '../../ui/avatar.js';
import { button } from '../../ui/button.js';
import { sectieKop } from '../../ui/balk.js';
import { openScherm } from '../../ui/scherm.js';
import { afficheKnop } from '../film/parts.js';
import { titelVan } from '../../core/films.js';
import { standHtml, laadFout } from '../vrienden/stand.js';
import { afspraakVan } from './agenda.js';
import { bron } from './bron.js';
import { voorbeeldBalk } from './demo/balk.js';
import { herinner } from './herinner.js';
import { kijkMee } from './leven.js';
import { aftelTekst } from './klok.js';
import { beeldVan } from './logic.js';
import { paginaVan } from './pagina.js';

const tk = (k, v) => t('quiz.pagina.' + k, v);
const knopHtml = k => button({ label: k.label, act: k.act, variant: k.pri ? 'pri' : '' });
const knoppen = l => (l.length ? `<div class="acts">${l.map(knopHtml).join('')}</div>` : '');

const prijsHtml = p => `<section class="qprijs"><h2>${p.kop}</h2><p>${p.regel}</p>${knoppen([p.knop])}</section>`;
function standDeel(s, d, nu) {
  const af = d.afmelden && s.stil;
  return `<section class="qstand"${d.bezig ? ' aria-busy="true"' : ''}>${s.kop ? `<h2>${s.kop}${s.tot ? ` <span data-tot="${s.tot}" role="timer">${aftelTekst(s.tot - nu)}</span>` : ''}</h2>` : ''}
    ${s.stoelen ? `<p class="qstoelen">${s.stoelen.tekst}</p>` : ''}${s.regels.map(r => `<p>${s.reden ? esc(r) : r}</p>`).join('')}${knoppen(s.knoppen)}
    ${s.stil ? `${af ? `<p>${tk('afmelden.uitleg')}</p>` : ''}<button class="linkbtn" data-act="${s.stil.act}">${af ? tk('afmelden.ja') : s.stil.label}</button>` : ''}</section>`;
}
const films = l => `<section>${sectieKop(tk('kop.films'))}${l.length ? `<div class="qfilms">${l.map(id => afficheKnop(id, titelVan({ id }))).join('')}</div>` : `<p>${tk('filmsKomen')}</p>`}</section>`;
const uitslag = (u, eerder) => `<section class="quitslag">${eerder ? sectieKop(tk('kop.vorige')) : ''}<ol>${u.top.map(x => `<li${x.jij ? ' class="jij"' : ''}><b>${x.plek}</b>${avatar(x.naam, x.id || '', { maat: 32, jij: x.jij })}<span>${esc(x.naam)}</span><i>${x.punten}</i></li>`).join('')}</ol><p>${u.mijn}</p></section>`;
const week = l => `<section>${sectieKop(tk('kop.week'))}<ol class="qweek">${l.map(r => `<li class="${r.nu ? 'nu' : r.geweest ? 'geweest' : ''}"><b>${r.dag} ${r.klok}</b> <span>${r.wat}</span></li>`).join('')}</ol></section>`;
const rij = (label, act, extra = '') => `<button class="kv" data-act="${act}"${extra}><span>${label}</span></button>`;
function meer(p, b) {
  const h = herinner.kan() && herinner.staat();
  return `<section class="qmeer">${p.oefenen ? rij(tk('knop.oefen'), 'quizOefen') : ''}${h ? `<button class="kv" role="switch" aria-checked="${h.opgeven}" data-act="quizHerinner"><span>${tk('knop.herinner')}</span><b>${t('quiz.herinner.' + (h.opgeven ? 'aan' : 'uit'))}</b></button>` : ''}
    ${!isNative() && afspraakVan(b) ? rij(tk('knop.agenda'), 'quizAgenda') : ''}${rij(t('quiz.regels'), 'quizRegels')}</section>`;
}

/** d = {bezig, afmelden} (meedoen.js) */
export function drawQuiz(d) {
  kijkMee();
  const s = bron().stand(), nu = bron().nu(), b = beeldVan(s, nu), balk = bron().voorbeeld ? voorbeeldBalk() : '';
  if (b.stand !== 'ok') return openScherm({ titel: t('quiz.naam') }, balk + (standHtml(b, laadFout, 'quizOpnieuw') || `<p class="vstand">${tk('geenQuiz')}</p>`), { smal: true });
  const p = paginaVan(b, nu, { web: !isNative() });
  openScherm({ titel: t('quiz.naam') }, `${balk}${p.prijs ? prijsHtml(p.prijs) : ''}${p.win ? `<section class="qwin"><h2>${p.win}</h2><p>${p.doel}</p></section>` : `<p class="qnaam">${p.naam}</p>`}${standDeel(p.stand, d, nu)}${p.ook ? `<p class="small">${p.ook}</p>` : ''}
    ${p.uitslag ? uitslag(p.uitslag, !p.mee) : ''}${p.films ? films(p.films) : ''}${p.week ? week(p.week) : ''}
    <section>${sectieKop(tk('kop.uitleg'))}<ul class="quitleg">${p.uitleg.map(r => `<li>${r}</li>`).join('')}</ul></section>${meer(p, b)}`, { smal: true });
}
