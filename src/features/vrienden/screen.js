// Vrienden-tab (demo): activiteit en chats, en een voorbeeldchat.
import { esc } from '../../core/format.js';
import { zetHtml } from '../../core/dom.js';
import { S } from '../../core/shell.js';
import { openSheet } from '../../core/sheets.js';
import { t, fmtRelative } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { balk, balkKeuze } from '../../ui/balk.js';
import { avatar } from '../../ui/avatar.js';
import { poster, phHtml } from '../film/parts.js';
import { affiche } from '../../ui/affiche.js';
import { samenBlok } from './samen-screen.js';
import { friends, activity, samenItems, chats, chatOf, tmdbOn } from './logic.js';

const av = f => avatar(f.n, f.id);
const smallPo = (id, ti) => tmdbOn() ? (poster(id, 'w154', ti) || phHtml(ti, true)) : phHtml(ti, true);
const wanneer = w => /^\d/.test(w) ? w : t('vrienden.wanneer.' + w);

export function viewSocial(m) {
  const tab = S.soc || 'act';
  const note = `<div class="notice"><span>${t('vrienden.voorbeeld')}</span></div>`;
  const seg = balk(balkKeuze([{ attr: 'data-soc="act"', aan: tab === 'act', tekst: t('vrienden.activiteit') }, { attr: 'data-soc="chat"', aan: tab === 'chat', tekst: t('vrienden.chats') }]));
  let body;
  if (tab === 'act') {
    const samen = tmdbOn() ? samenBlok(samenItems(), id => samenItems().find(x => x.filmId === id).t).html : '';
    body = `${samen}<div class="frow"><button class="fr inv" data-act="invite"><span class="av">${svg('plus', 2)}</span>${t('vrienden.uitnodigen')}</button>${friends().map(f => `<div class="fr">${av(f)}${esc(f.n)}</div>`).join('')}</div>
    <h2 class="sec">${t('vrienden.watKijken')}</h2>` + activity().map(a =>
      `<div class="act">${av(a.fr)}<div class="tx"><b>${esc(a.fr.n)}</b> ${t('vrienden.act.' + a.soort, { t: `<b>${esc(a.t)}</b>` })}${a.q ? `<q>${esc(t('vrienden.q.' + a.q))}</q>` : ''}<small>${fmtRelative(a.at)}</small></div><button data-open="${a.id}" aria-label="${esc(a.t)}">${affiche(smallPo(a.id, a.t), a.r, true)}</button></div>`).join('');
  } else {
    body = chats().map((c, i) => {
      const lt = typeof c.last[1] === 'string' ? t('vrienden.bericht.' + c.last[1]) : t('vrienden.filmBericht', { t: c.last[1].t });
      return `<button class="chat" data-chat="${i}">${av(c.fr)}<span class="t"><b>${esc(c.fr.n)}${c.nw ? '<i class="dot"></i>' : ''}</b><small>${c.last[0] === 'out' ? t('vrienden.jij') : ''}${esc(lt)}</small></span><span class="tm">${wanneer(c.tm)}</span></button>`;
    }).join('');
  }
  zetHtml(m, seg + note + body);
}

export function drawChat(desc) {
  const c = chatOf(desc.i); if (!c) { openSheet(''); return } const f = c.fr;
  const bub = ([dir, x]) => {
    if (typeof x === 'string') return `<div class="bub${dir === 'out' ? ' out' : ''}">${esc(t('vrienden.bericht.' + x))}</div>`;
    return `<div class="bub film${dir === 'out' ? ' out' : ''}" style="align-self:${dir === 'out' ? 'flex-end' : 'flex-start'}"><button data-open="${x.id}" aria-label="${esc(x.t)}">${smallPo(x.id, x.t)}</button><span><small>${dir === 'out' ? t('vrienden.jijStuurde') : t('vrienden.stuurde', { naam: esc(f.n) })}</small><b>${esc(x.t)}</b><button class="linkbtn" data-open="${x.id}">${t('vrienden.bekijk')}</button></span></div>`;
  };
  openSheet(`<div class="chead">${av(f)}<div><h3 class="mq" style="font-size:26px">${esc(f.n)}</h3><div class="sub" style="margin-top:0">${t('vrienden.voorbeeldchat')}</div></div></div>
  <div class="bubbles">${c.m.map(bub).join('')}</div>
  <div class="cinput"><input class="field" type="text" placeholder="${t('vrienden.binnenkort')}" disabled aria-label="${t('vrienden.bericht0')}"><button class="btn pri" disabled>${t('vrienden.stuur')}</button></div>`, { tall: true });
}
