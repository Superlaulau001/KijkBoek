// Chat 1-op-1 (fase 2, blok S7): de lijst met gesprekken (onder 'Chats' in de Vrienden-tab), het gesprek zelf (sheet
// 'gesprek') en 'Stuur naar…' (sheet 'chatKies', ook om een film te delen). Zelfde opbouw als de demo (.chat, .bub,
// .cinput); de echte vormgeving komt in de ontwerpfase. Alleen tekenen; wat de knoppen doen staat in index.js.
import { esc } from '../../core/format.js';
import { $, zetHtml } from '../../core/dom.js';
import { openSheet } from '../../core/sheets.js';
import { t, fmtRelative, locale } from '../../core/i18n/index.js';
import { META } from '../../core/tmdb/meta.js';
import { avatar } from '../../ui/avatar.js';
import { button } from '../../ui/button.js';
import { poster, phHtml } from '../film/parts.js';
import { gesprekkenStand, laadGesprekken, berichtenStand, infoVan, laadBerichten, ongelezenTotaal } from './logic.js';
import { MAX_TEKENS } from '../../core/gedeeld/chat.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { meldKnop } from '../melden/screen.js';
import { meldenAan } from '../melden/logic.js';

const tk = (k, v) => t('chat.' + k, v);
const naamVan = i => (i && i.gebruikersnaam ? i.weergavenaam || i.gebruikersnaam : tk('verwijderdAccount'));
const titelVan = id => META.get(id)?.t || t('ui.onbekendeFilm');
export const foutTekst = f => tk('fout.' + (['niet-gevonden', 'geen-vriend', 'kan-niet-sturen', 'leeg', 'te-lang', 'te-snel', 'offline', 'niet-beschikbaar'].includes(f) ? f : 'anders'));

/** Wat er in de lijst onder de naam staat: het laatste bericht. */
function voorproef(l) {
  const x = l.laatste, jij = x.vanMij ? tk('jij') : '';
  if (x.verwijderd) return jij + tk('verwijderd');
  if (x.verborgen) return jij + tk('verborgen');
  if (x.filmId != null && !x.tekst) return jij + tk('film', { t: titelVan(x.filmId) });
  return jij + (x.vanMij ? x.tekst : maskeer(x.tekst));
}

/** De gesprekken onder 'Chats' in de Vrienden-tab. */
export function chatsHtml() {
  laadGesprekken();
  const s = gesprekkenStand();
  const nieuw = `<div class="acts">${button({ label: tk('nieuw'), act: 'chatNieuw' })}</div>`;
  if (s.stand === 'laden') return `<p class="small" role="status">${tk('laden')}</p>`;
  if (s.stand === 'fout') return `<p class="small">${foutTekst(s.fout)}</p><div class="acts">${button({ label: tk('opnieuw'), act: 'chatsOpnieuw' })}</div>`;
  if (!s.lijst.length) return `<p class="small">${tk('geen')}</p>${nieuw}`;
  return s.lijst.map(l => `<button class="chat" data-gesprek="${esc(l.id)}">${avatar(naamVan(l), l.gebruikersnaam || l.id)}
    <span class="t"><b>${esc(naamVan(l))}${l.ongelezen ? `<i class="dot" aria-label="${esc(tk('ongelezen', { n: l.ongelezen }))}"></i>` : ''}</b>
    <small>${esc(voorproef(l))}</small></span><span class="tm">${fmtRelative(l.laatste.moment)}</span></button>`).join('') + nieuw;
}

/** Alleen de lijst #vr-chats in de Vrienden-tab opnieuw tekenen. */
export function zetChats() { const el = $('#vr-chats'); if (el) zetHtml(el, chatsHtml()) }

/** Het aantal ongelezen berichten naast 'Chats' (in de knop bovenaan de Vrienden-tab). */
const tellerBinnen = () => { const n = ongelezenTotaal(); return n ? ` <span class="vr-aantal">${n}</span>` : '' };
export const chatsTeller = () => `<span id="vr-chat-n">${tellerBinnen()}</span>`;
/** Alleen dat getal bijwerken, niet de hele tab (anders verspringt de tab en verlies je wat je aan het typen was). */
export function zetChatsTeller() { const el = $('#vr-chat-n'); if (el) zetHtml(el, tellerBinnen()) }

// ---------- het gesprek ----------
const tijd = ms => new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit' }).format(ms);
const dag = ms => {
  const d = new Date(ms), nu = new Date(), gisteren = new Date(nu); gisteren.setDate(nu.getDate() - 1);
  if (d.toDateString() === nu.toDateString()) return tk('vandaag');
  if (d.toDateString() === gisteren.toDateString()) return tk('gisteren');
  return new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long' }).format(d);
};

function filmKaart(b, info, kiesbaar) {
  const titel = titelVan(b.filmId);
  const wie = b.vanMij ? tk('jijStuurde') : tk('stuurde', { naam: esc(naamVan(info)) });
  const opties = kiesbaar ? `<button class="linkbtn ch-opties" data-ch-bericht="${esc(b.id)}" aria-label="${esc(tk('opties'))}">⋯</button>` : '';
  return `<button data-open="${b.filmId}" aria-label="${esc(titel)}">${poster(b.filmId, 'w154', titel) || phHtml(titel, true)}</button>
    <span><small>${wie}</small><b>${esc(titel)}</b><button class="linkbtn" data-open="${b.filmId}">${tk('bekijk')}</button>${opties}</span>`;
}

/** Onder een eigen bericht: wordt verstuurd, niet verstuurd (opnieuw), of gelezen. */
function onder(b, gelezen) {
  if (b.status === 'bezig') return `<small class="ch-stand">${tk('bezig')}</small>`;
  if (b.status === 'mislukt') return `<small class="ch-stand ch-mis">${foutTekst(b.fout)} <button class="linkbtn" data-ch-opnieuw="${esc(b.id)}">${tk('opnieuwSturen')}</button></small>`;
  return gelezen ? `<small class="ch-stand">${tk('gelezen')}</small>` : '';
}

/**
 * Eén bericht. Aantikken (tekst: de bubbel; film: ⋯): je eigen bericht verwijderen, of dat van de ander melden (S6).
 */
function bubbel(b, info, gekozen, gelezen) {
  const kant = b.vanMij ? ' out' : '';
  const kiesbaar = !b.verwijderd && !b.verborgen && b.status !== 'bezig' && (b.vanMij || meldenAan());
  let inhoud;
  if (b.verwijderd || b.verborgen) inhoud = `<div class="bub ch-weg${kant}">${tk(b.verwijderd ? 'verwijderd' : 'verborgen')}</div>`;
  else {
    const film = b.filmId != null ? `<div class="bub film${kant}">${filmKaart(b, info, kiesbaar && !b.tekst)}</div>` : '';
    const binnen = `${esc(b.vanMij ? b.tekst : maskeer(b.tekst))}<small class="ch-tijd">${tijd(b.moment)}</small>`;
    const tekst = !b.tekst ? '' : kiesbaar
      ? `<button class="bub ch-tekst${kant}" data-ch-bericht="${esc(b.id)}" aria-expanded="${gekozen === b.id}">${binnen}</button>`
      : `<div class="bub ch-tekst${kant}">${binnen}</div>`;
    inhoud = film + tekst;
  }
  const weg = gekozen !== b.id || !kiesbaar ? ''
    : b.vanMij ? `<button class="linkbtn ch-wegknop" data-ch-weg="${esc(b.id)}">${tk('verwijderen')}</button>`
    : meldKnop({ soort: 'bericht', doel: b.id, wie: info?.gebruikersnaam || null, klasse: 'linkbtn ch-wegknop' });
  return `<div class="ch-bericht${kant}">${inhoud}${weg}${b.vanMij ? onder(b, gelezen) : ''}</div>`;
}

/** De berichten (alleen dit deel wordt opnieuw getekend, zodat het typen doorgaat). */
export function berichtenHtml(desc) {
  const s = berichtenStand(desc.id), info = infoVan(desc.id);
  if (s.stand === 'laden') return `<p class="small" role="status">${tk('laden')}</p>`;
  if (s.stand === 'fout') return `<p class="small">${foutTekst(s.fout)}</p><div class="acts">${button({ label: tk('opnieuw'), act: 'chatOpnieuw' })}</div>`;
  if (!s.berichten.length) return `<p class="small ch-leeg">${tk('begin', { naam: esc(naamVan(info)) })}</p>`;
  const anderLas = info?.anderGelezenTot || 0;
  const laatsteGelezen = [...s.berichten].reverse().find(b => b.vanMij && b.volgnr != null && b.volgnr <= anderLas);
  let vorigeDag = '';
  const delen = s.berichten.map(b => {
    const d = dag(b.moment), kop = d !== vorigeDag ? `<p class="ch-dag">${esc(d)}</p>` : '';
    vorigeDag = d;
    return kop + bubbel(b, info, desc.kies, b === laatsteGelezen);
  });
  const meer = s.meer ? `<div class="acts">${button({ label: s.laadtMeer ? tk('laden') : tk('ouder'), act: 'chatMeer', attrs: s.laadtMeer ? { disabled: 'disabled' } : {} })}</div>` : '';
  return meer + delen.join('');
}

/** Alleen de berichten opnieuw tekenen; onderaan blijven als je daar al was (of naarOnder). */
export function zetBerichten(desc, { naarOnder = false } = {}) {
  const el = $('#ch-berichten'), p = $('#panel');
  if (!el || !p) return;
  const onderaan = naarOnder || p.scrollHeight - p.scrollTop - p.clientHeight < 80;
  zetHtml(el, berichtenHtml(desc));
  if (onderaan) p.scrollTop = p.scrollHeight;
}

/** Sheet 'gesprek'. desc: {id, kies (gekozen eigen bericht)} */
export function drawGesprek(desc) {
  laadBerichten(desc.id);
  const info = infoVan(desc.id);
  const kop = info && info.gebruikersnaam
    ? `<button class="vr-wie" data-vriend="${esc(info.gebruikersnaam)}">${avatar(naamVan(info), info.gebruikersnaam)}<span class="vr-namen"><b>${esc(naamVan(info))}</b><small>@${esc(info.gebruikersnaam)}</small></span></button>`
    : `<div class="vr-wie">${avatar(naamVan(info), desc.id)}<span class="vr-namen"><b>${esc(naamVan(info))}</b></span></div>`;
  const invoer = info && info.kanSturen === false
    ? `<p class="small ch-dicht">${tk('dicht')}</p>`
    : `<div class="cinput ch-invoer"><textarea class="field" id="ch-tekst" rows="1" maxlength="${MAX_TEKENS}" enterkeyhint="send" placeholder="${esc(tk('plaats'))}" aria-label="${esc(tk('plaats'))}">${esc(desc.concept || '')}</textarea>${button({ label: tk('stuur'), act: 'chatStuur', variant: 'pri' })}</div>`;
  openSheet(`<div class="chead">${kop}</div><div class="bubbles" id="ch-berichten" aria-live="polite">${berichtenHtml(desc)}</div>${invoer}`, { tall: true });
  const p = $('#panel'); if (p) p.scrollTop = p.scrollHeight;
}
export const conceptTekst = () => $('#ch-tekst')?.value ?? '';
export function leegInvoer() { const el = $('#ch-tekst'); if (el) { el.value = ''; el.style.height = '' } }

/** Sheet 'chatKies': kies een vriend om mee te chatten, of om een film naar te sturen (desc.filmId). */
export function drawChatKies(desc, vrienden) {
  const kop = desc.filmId != null ? tk('stuurNaar', { t: esc(titelVan(desc.filmId)) }) : tk('nieuw');
  const lijst = vrienden === undefined ? `<p class="small" role="status">${tk('laden')}</p>`
    : vrienden.length ? `<ul class="vr-lijst">${vrienden.map(p => `<li class="vr-rij"><button class="vr-wie" data-ch-met="${esc(p.gebruikersnaam)}">${avatar(p.weergavenaam, p.gebruikersnaam)}<span class="vr-namen"><b>${esc(p.weergavenaam)}</b><small>@${esc(p.gebruikersnaam)}</small></span></button></li>`).join('')}</ul>`
    : `<p class="small">${tk('geenVrienden')}</p>`;
  const anders = desc.filmId != null ? `<div class="acts">${button({ label: tk('anders'), act: 'chatDeelAnders' })}</div>` : '';
  openSheet(`<h3 class="mq">${kop}</h3>${lijst}${anders}`);
}
