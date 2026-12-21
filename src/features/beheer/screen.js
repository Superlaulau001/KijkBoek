// Beheer (fase 2, blok S6c): het blok 'Beheer' in Instellingen (alleen voor beheerders) en de sheet 'beheer' met de
// open meldingen. De gemelde tekst staat er ongefilterd (de beheerder moet zien wat er echt staat). Alleen tekenen; wat
// de knoppen doen staat in index.js.
import { esc, fmtDate } from '../../core/format.js';
import { openSheet, topS, keepTop } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { button } from '../../ui/button.js';
import { isBeheerder, meldingenStand, laadMeldingen, sleutel } from './logic.js';

const tk = (k, v) => t('beheer.' + k, v);
const FOUTEN = ['geen-toegang', 'niet-gevonden', 'offline', 'niet-beschikbaar'];
export const foutTekst = f => tk('fout.' + (FOUTEN.includes(f) ? f : 'anders'));
export const hertekenBeheer = () => { const d = topS(); if (d && (d.k === 'beheer' || d.k === 'settings')) keepTop() };

/** Het blok in Instellingen (slot 'acties'): niets als je geen beheerder bent. */
export function beheerBlok() {
  if (!isBeheerder(hertekenBeheer)) return '';
  return `<label class="lab">${tk('kop')}</label><p class="small">${tk('uitleg')}</p>
    <div class="acts">${button({ label: tk('open'), act: 'beheerOpen' })}</div>`;
}

const knop = (wat, k, variant = '', uit = false, label = tk(wat)) =>
  button({ label, variant, attrs: { 'data-beheer': wat, 'data-beheer-k': k, ...(uit ? { disabled: 'disabled' } : {}) } });

function item(m, desc, bezig) {
  const k = sleutel(m), uit = !!bezig;
  const wie = m.gebruikersnaam ? tk('van', { naam: esc(m.gebruikersnaam) }) : m.soort === 'tmdb_review' ? '' : tk('verwijderdAccount');
  const labels = [m.verborgen ? tk('verborgen') : '', m.geschorst ? tk('geschorst') : ''].filter(Boolean).map(l => `<b class="bh-label">${l}</b>`).join(' ');
  const inhoud = m.soort === 'tmdb_review' ? '' : `<p class="bh-inhoud">${m.inhoud ? esc(m.inhoud) : tk('geenInhoud')}</p>`;
  const film = m.filmId != null ? `<button class="linkbtn" data-open="${m.filmId}">${tk('film')}</button>` : '';
  const toel = m.toelichtingen.length ? `<p class="small">${tk('toelichting')}:</p><ul class="bh-toel">${m.toelichtingen.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  const redenen = m.redenen.map(r => t('melden.reden.' + r)).join(', ');
  let acties;
  if (desc.zeker === k) acties = `<p class="small">${tk('schorsenUitleg')}</p><div class="acts">${knop('schorsen', k, 'dng', uit, tk('schorsenZeker', { naam: m.gebruikersnaam }))}${button({ label: tk('annuleer'), act: 'beheerAnnuleer' })}</div>`;
  else {
    const eerst = m.verborgen ? knop('terugzetten', k, '', uit) : knop('verbergen', k, 'pri', uit);
    const schors = m.soort === 'tmdb_review' || !m.gebruikersnaam ? '' : m.geschorst ? knop('opheffen', k, '', uit) : knop('schorsen', k, 'dng', uit);
    acties = `<div class="acts">${eerst}${knop('laten', k, '', uit)}${schors}</div>`;
  }
  return `<article class="bh-item"><div class="rh"><b>${tk('soort.' + m.soort)}</b><small>${[wie, fmtDate(new Date(m.eerste).toISOString().slice(0, 10))].filter(Boolean).join(' · ')}</small></div>
    <p class="small">${tk('aantal', { n: m.aantal })} · ${esc(redenen)} ${labels}</p>${inhoud}${film}${toel}${acties}</article>`;
}

/** Sheet 'beheer'. desc: {zeker (sleutel van een melding waarbij 'schorsen' bevestigd moet worden)} */
export function drawBeheer(desc) {
  const s = meldingenStand(), kop = `<h3 class="mq">${tk('titel')}</h3>`;
  if (s.stand === 'laden') { laadMeldingen(hertekenBeheer); openSheet(`${kop}<p class="small" role="status">${tk('laden')}</p>`); return }
  if (s.stand === 'fout') { openSheet(`${kop}<p class="small">${foutTekst(s.fout)}</p><div class="acts">${button({ label: tk('opnieuw'), act: 'beheerVernieuw' })}</div>`); return }
  const lijst = s.lijst.length ? s.lijst.map(m => item(m, desc, s.bezig)).join('') : `<p class="small">${tk('geen')}</p>`;
  openSheet(`${kop}${s.fout ? `<p class="small" role="alert">${foutTekst(s.fout)}</p>` : ''}<div class="bh-lijst">${lijst}</div>
    <div class="acts">${button({ label: tk('vernieuw'), act: 'beheerVernieuw' })}</div>`, true);
}
