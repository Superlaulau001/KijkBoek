// Een groep: de zaal, de groepschat en wat iedereen deed. Alleen tekenen. desc: {id, gekozen: id van een persoon, rol: plek in de zaal, n}
import { esc } from '../../core/format.js';
import { $ } from '../../core/dom.js';
import { openSheet } from '../../core/sheets.js';
import { t, fmtMoment } from '../../core/i18n/index.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { avatar, groepsTeken } from '../../ui/avatar.js';
import { button } from '../../ui/button.js';
import { kopBalk, sectieKop } from '../../ui/balk.js';
import { svg } from '../../ui/icon.js';
import { cijferTekst } from '../../ui/stars.js';
import { phHtml, bigPoster } from '../film/parts.js';
import { teller, voorproef } from '../chat/lijst-screen.js';
import { bron } from '../vrienden/bron.js';
import { standHtml } from '../vrienden/stand.js';
import { ledenTekst } from './leden.js';
import { zaalHtml, naamBij, titelBij, opent, teOpenen } from './zaal.js';

const tk = (k, v) => t('groepen.' + k, v), PER = 20;

function posters(a) {
  if (a.lijst) return `<button class="gastapel" data-vlijst="${esc(a.lijst.id)}" data-van="${esc(a.wie.id)}" aria-label="${esc(maskeer(a.lijst.naam))}">${a.lijst.films.slice(0, 3).map(id => bigPoster(id, '', 'w92')).reverse().join('')}</button>`;
  const titel = titelBij(a);
  return a.custom ? `<span class="gaposter">${phHtml(titel, true)}</span>` : `<button class="gaposter" data-open="${a.filmId}" aria-label="${esc(titel)}">${bigPoster(a.filmId, titel, 'w92')}</button>`;
}
function activiteit(a) {
  const p = a.wie, teken = avatar(p.naam, p.id, { maat: 46, jij: p.jij }), naam = esc(naamBij(p));
  const wat = a.lijst ? `${tk('doen.lijst')}<b class="galijst">${esc(p.jij ? a.lijst.naam : maskeer(a.lijst.naam))}</b>`
    : `${tk('doen.' + a.soort, { t: `<b>${esc(titelBij(a))}</b>` })}${a.r ? ` ${cijferTekst(a.r, { jij: p.jij })}` : ''}`;
  return `<li>${teOpenen(p) ? `<button class="gawie" data-vriend="${esc(p.id)}" aria-label="${naam}">${teken}</button>` : teken}
    <div><p class="gakop"><b>${naam}</b><span>${fmtMoment(a.gezienOp ?? a.moment)}</span></p><p class="gawat">${wat}</p>${a.citaat ? `<p class="citaat">${esc(p.jij ? a.citaat : maskeer(a.citaat))}</p>` : ''}</div>${posters(a)}</li>`;
}

export function drawGroep(d) {
  const s = bron().groep(d.id), g = s.groep;
  if (!g) return openSheet(`${kopBalk({ titel: tk('groep') })}${standHtml(s, f => tk('fout.' + f), 'groepOpnieuw') || `<p class="vstand">${tk('weg')}</p>`}`, { kaal: true, tabs: true, smal: true });
  const naam = maskeer(g.naam), chat = g.gesprek && bron().gesprek(g.gesprek).info, n = d.n || PER;
  if (!s.zaal.some(x => x.wie.id === d.gekozen)) d.gekozen = s.zaal[0]?.wie.id;
  openSheet(`${kopBalk({ teken: groepsTeken(g.leden, 44), titel: esc(naam), onder: esc(ledenTekst(g.leden, g.aantal)), rechts: { attr: `data-groep-menu="${esc(g.id)}"`, label: esc(tk('meer', { naam })) } })}
    <div class="groep">${zaalHtml(s.zaal, d.gekozen, naam)}
    ${chat ? `<div class="gchatvak"><button class="gchat" data-act="groepChat">${svg('quote', 2.1)}<span><b>${tk('chat')}</b><small>${esc(voorproef(chat.laatste, true))}</small></span>${teller(g.ongelezen, g.gedempt)}</button></div>` : ''}
    ${s.items.length ? `<div class="gakopvak">${sectieKop(tk('activiteit'))}</div><ul class="gact">${s.items.slice(0, n).map(activiteit).join('')}</ul>${s.items.length > n || s.meer ? `<div class="gameer">${button({ label: t('vrienden.meer'), act: 'groepMeer' })}</div>` : ''}` : ''}</div>`, { kaal: true, tabs: true, smal: true });
  const z = $('#g-zaal'); if (!z) return;
  z.scrollTop = d.rol || 0; z.addEventListener('scroll', () => { d.rol = z.scrollTop }, { passive: true });
}
