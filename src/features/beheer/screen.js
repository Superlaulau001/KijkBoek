// Beheer (fase 2, blok S6c): het blok 'Beheer' in Instellingen (alleen voor beheerders) en de sheet 'beheer' met de
// open meldingen. De gemelde tekst staat er ongefilterd (de beheerder moet zien wat er echt staat). Alleen tekenen; wat
// de knoppen doen staat in index.js.
import { sectieKop } from '../../ui/balk.js';
import { esc, fmtDate, iso } from '../../core/format.js';
import { openScherm } from '../../ui/scherm.js';
import { topS, keepTop } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { button } from '../../ui/button.js';
import { hertekenInstellingen } from '../instellingen/open.js';
import { meldenAan } from '../melden/logic.js';
import { isBeheerder, meldingenStand, laadMeldingen, sleutel, overzichtStand, laadOverzicht, okSleutel, tmdbReviewStand } from './logic.js';

const tk = (k, v) => t('beheer.' + k, v);
const FOUTEN = ['geen-toegang', 'niet-gevonden', 'offline', 'niet-beschikbaar'];
export const foutTekst = f => tk('fout.' + (FOUTEN.includes(f) ? f : 'anders'));
export const hertekenBeheer = () => { if (topS()?.k === 'beheer') keepTop(); else hertekenInstellingen() };

/** Het blok in Instellingen (slot 'beheer'): niets als je geen beheerder bent. */
export function beheerBlok() {
  if (!meldenAan() || !isBeheerder(hertekenBeheer)) return '';
  return `${sectieKop(tk('kop'))}<p class="small">${tk('uitleg')}</p>
    <div class="acts">${button({ label: tk('open'), act: 'beheerOpen' })}</div>`;
}

const knop = (wat, k, variant = '', uit = false, label = tk(wat)) =>
  button({ label, variant, attrs: { 'data-beheer': wat, 'data-beheer-k': k, ...(uit ? { disabled: 'disabled' } : {}) } });

const blok = tekst => `<p class="bh-inhoud citaat">${tekst ? esc(tekst) : tk('geenInhoud')}</p>`;
/** Wat er gemeld is (de kopie van toen), en wat er nu staat als dat anders is. */
function gemeldEnNu(m) {
  if (!m.gemeld || m.gemeld === m.inhoud) return blok(m.gemeld ?? m.inhoud);
  return `<p class="small">${tk('gemeld')}</p>${blok(m.gemeld)}<p class="small">${tk('nu')}</p>${blok(m.inhoud)}`;
}
/** Een TMDB-review: schrijver en begin van de tekst, opgehaald zoals het filmscherm dat doet. */
function tmdbInhoud(m) {
  const r = tmdbReviewStand(m, hertekenBeheer);
  if (r.stand === 'ok') return `<p class="bh-inhoud citaat" lang="en"><b>${esc(r.a)}</b>: ${esc(r.c)}</p>`;
  return `<p class="small">${tk('tmdb.' + r.stand)}</p>`;
}

function item(m, desc, bezig) {
  const k = sleutel(m), uit = !!bezig;
  const wie = m.gebruikersnaam ? tk('van', { naam: esc(m.gebruikersnaam) }) : m.soort === 'tmdb_review' ? '' : tk('verwijderdAccount');
  const labels = [m.verborgen ? tk('verborgen') : '', m.geschorst ? tk('geschorst') : ''].filter(Boolean).map(l => `<b class="bh-label">${l}</b>`).join(' ');
  const inhoud = m.soort === 'tmdb_review' ? tmdbInhoud(m) : gemeldEnNu(m);
  const film = m.filmId != null ? `<button class="linkbtn" data-open="${m.filmId}">${tk('film')}</button>` : '';
  const toel = m.toelichtingen.length ? `<p class="small">${tk('toelichting')}:</p><ul class="bh-toel">${m.toelichtingen.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  const redenen = m.redenen.map(r => t('melden.reden.' + r)).join(', ');
  let acties;
  if (desc.zeker === k) acties = `<p class="small">${tk('schorsenUitleg')}</p><div class="acts">${knop('schorsen', k, 'dng', uit, tk('schorsenZeker', { naam: m.gebruikersnaam }))}${button({ label: tk('annuleer'), act: 'beheerAnnuleer' })}</div>`;
  else {
    const eerst = m.verborgen ? knop('terugzetten', k, '', uit) : knop('verbergen', k, 'pri', uit);
    const schors = m.soort === 'tmdb_review' || !m.gebruikersnaam ? '' : m.geschorst ? knop('opheffen', k, '', uit) : knop('schorsen', k, 'dng', uit);
    acties = `<div class="acts">${eerst}${knop('laten', k, '', uit, tk(m.verborgen ? 'latenVerborgen' : 'laten'))}${schors}</div>`;
  }
  return `<article class="bh-item"><div class="rh"><b>${tk('soort.' + m.soort)}</b><small>${[wie, fmtDate(iso(new Date(m.eerste)))].filter(Boolean).join(' · ')}</small></div>
    <p class="small">${tk('aantal', { n: m.aantal })} · ${esc(redenen)} ${labels}</p>${inhoud}${film}${toel}${acties}</article>`;
}

const okKnop = (wat, k, uit) => button({ label: tk(wat), attrs: { 'data-beheer-o': wat, 'data-beheer-k': k, ...(uit ? { disabled: 'disabled' } : {}) } });

/** Het overzicht: geschorste accounts en verborgen dingen zonder open meldingen, met opheffen of terugzetten. */
function overzicht() {
  const s = overzichtStand(), kop = `<h4 class="sec">${tk('overzicht.kop')}</h4>`;
  if (s.stand === 'laden') { laadOverzicht(hertekenBeheer); return `${kop}<p class="small" role="status">${tk('laden')}</p>` }
  if (s.stand === 'fout') return `${kop}<p class="small">${foutTekst(s.fout)}</p>`;
  if (!s.lijst.length) return `${kop}<p class="small">${tk('overzicht.geen')}</p>`;
  return `${kop}<div class="bh-lijst">${s.lijst.map(o => {
    const k = okSleutel(o), schorsing = o.soort === 'schorsing', uit = !!s.bezig;
    const wie = o.gebruikersnaam ? tk('van', { naam: esc(o.gebruikersnaam) }) : o.soort === 'tmdb_review' ? '' : tk('verwijderdAccount');
    const label = schorsing ? tk('geschorst') : `${tk('soort.' + o.soort)} · ${tk('overzicht.' + o.reden)}`;
    const inhoud = o.soort === 'tmdb_review' ? '' : blok(o.inhoud);
    const film = o.filmId != null ? `<button class="linkbtn" data-open="${o.filmId}">${tk('film')}</button>` : '';
    return `<article class="bh-item"><div class="rh"><b>${label}</b><small>${[wie, fmtDate(iso(new Date(o.sinds)))].filter(Boolean).join(' · ')}</small></div>
      ${inhoud}${film}<div class="acts">${okKnop(schorsing ? 'opheffen' : 'terugzetten', k, uit)}</div></article>`;
  }).join('')}</div>`;
}

/** Sheet 'beheer'. desc: {zeker (sleutel van een melding waarbij 'schorsen' bevestigd moet worden)} */
export function drawBeheer(desc) {
  const s = meldingenStand(), kop = { titel: tk('titel') };
  if (s.stand === 'laden') { laadMeldingen(hertekenBeheer); openScherm(kop, `<p class="small" role="status">${tk('laden')}</p>`, { smal: true }); return }
  if (s.stand === 'fout') { openScherm(kop, `<p class="small">${foutTekst(s.fout)}</p><div class="acts">${button({ label: tk('opnieuw'), act: 'beheerVernieuw' })}</div>`, { smal: true }); return }
  const lijst = s.lijst.length ? s.lijst.map(m => item(m, desc, s.bezig)).join('') : `<p class="small">${tk('geen')}</p>`;
  openScherm(kop, `${s.fout ? `<p class="small" role="alert">${foutTekst(s.fout)}</p>` : ''}<div class="bh-lijst">${lijst}</div>
    ${overzicht()}<div class="acts">${button({ label: tk('vernieuw'), act: 'beheerVernieuw' })}</div>`, { smal: true });
}
