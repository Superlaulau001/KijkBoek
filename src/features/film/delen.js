// Een film delen: naar een vriend in de app, als verhaal (een plaatje, share.js) of als tekst. De knoppen staan in het menu van de film.
import { registerActions } from '../../core/actions.js';
import { show, back, sluit } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { fmtR } from '../../core/format.js';
import { APP_LINK } from '../../app.config.js';
import { flags } from '../../flags.js';
import { isBezoeker } from '../../core/bezoek.js';
import { isTmdb } from '../../core/tmdb/client.js';
import { META } from '../../core/tmdb/meta.js';
import { shareText } from '../../core/share.js';
import { chatAan } from '../chat/logic.js';
import { bron } from '../vrienden/bron.js';
import { cur } from './logic.js';

/** Kan deze film naar een vriend? Alleen met de chat (of het voorbeeld ervan), en een film die je zelf toevoegde kent een ander niet. */
export const naarVriendKan = f => (chatAan() || (flags.vriendenDemo && bron().kan().chat)) && !isBezoeker() && isTmdb(f.id);

/** 'Ik gaf Baan vier (2025) 4,2 van de 5 sterren.' of 'Baan vier (2025), van Ilse Vermeer'. */
export function deelTekst({ f, d }) {
  const m = f.custom ? null : META.get(f.id), film = f.t + (m?.y ? ` (${m.y})` : ''), maker = m?.dir?.[0]?.[1];
  return d.logs.length && d.rating ? t('film.deelCijfer', { film, s: fmtR(d.rating) }) : maker ? t('film.deelMaker', { film, wie: maker }) : film;
}
async function deelKaart(c) {
  // de deelkaart (canvas) pas laden bij de eerste keer; zit wel in de offline-lijst van de service worker
  try { const { shareCard } = await import('./share.js'); await shareCard(c) }
  catch (e) { console.warn('Deelkaart mislukt:', e); toast(t('film.kaartMislukt')) }   // bijv. het losse bestand is er niet meer (website, na een nieuwe versie)
}

registerActions({
  naarVriend() { const c = cur(); if (!c?.menu) return; sluit(); show({ k: 'chatKies', filmId: c.f.id }) },   // eerst het menu dicht: 'terug' brengt je bij de film
  chatDeelAnders() { back(); const c = cur(); if (c) deelKaart(c) },   // 'Delen via…' onder je vrienden
  verhaal() { const c = cur(); if (c) deelKaart(c) },
  async share() {
    const c = cur(); if (!c) return;
    const r = await shareText(deelTekst(c) + (APP_LINK && isTmdb(c.f.id) ? ` ${APP_LINK}/film/${c.f.id}` : ''));   // alleen een link als er een echte is
    if (r === 'gekopieerd') toast(t('film.deelGekopieerd')); else if (r === 'mislukt') toast(t('film.delenMislukt'));
  }
}, { account: { naarVriend: 'vrienden', chatDeelAnders: 'vrienden' } });
