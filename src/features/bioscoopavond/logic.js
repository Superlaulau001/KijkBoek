// Rekenwerk van de filmspeler, zonder browser erbij (test/bioscoopavond.test.js).
import { locale } from '../../core/i18n/index.js';
import { cap } from '../../core/format.js';

/**
 * Hoe speelt deze browser de film? 'zelf' (Safari), 'hls' (met hls.js) of null (het kan niet).
 * kanZelf: de browser zegt dat hij HLS kan. Dat alleen is niet genoeg, want nieuwe versies van Chrome zeggen het ook. Daarom gaat 'zelf' alleen voor als
 * er ook ManagedMediaSource is: dat heeft alleen Safari, en zo blijft AirPlay werken. kanMse: de browser kan stukjes film van hls.js aannemen.
 */
export const kiesManier = ({ kanZelf, managed, kanMse }) => (kanZelf && managed ? 'zelf' : kanMse ? 'hls' : kanZelf ? 'zelf' : null);

/** Hoeveel minuten de film nog duurt, afgerond en minstens 1. null = nog niet bekend. */
export const minutenOver = (duur, nu) => (Number.isFinite(duur) && duur > 0 ? Math.max(1, Math.round((duur - nu) / 60)) : null);

/** Naam van een taal in de taal van de app: 'en' → 'Engels' / 'English'. Kent de browser hem niet, dan de naam die de film zelf geeft. */
export function taalNaam(code, anders = '') {
  try { const n = new Intl.DisplayNames(locale(), { type: 'language', fallback: 'none' }).of(code); if (n) return cap(n) } catch (e) {}
  return anders || code;
}

const isOndertitel = s => s.kind === 'subtitles' || s.kind === 'captions';
/** Herkent een ondertitel, ook als de film opnieuw is geladen en de browser er een nieuwe lijst van maakte. */
export const spoorSleutel = s => s.language + '|' + s.label;

/** De keuzes voor het menu Ondertitels, op alfabet: [{sleutel, naam}]. sporen = video.textTracks. */
export const ondertitels = sporen => [...sporen].filter(isOndertitel)
  .map(s => ({ sleutel: spoorSleutel(s), naam: taalNaam(s.language, s.label) }))
  .sort((a, b) => a.naam.localeCompare(b.naam, locale()));

/** Zet de gekozen ondertitel aan en de rest uit ('' = alles uit). */
export function zetOndertitel(sporen, sleutel) {
  for (const s of [...sporen].filter(isOndertitel)) { const stand = spoorSleutel(s) === sleutel ? 'showing' : 'disabled'; if (s.mode !== stand) s.mode = stand }
}
/** Welke ondertitel staat aan? '' = geen. */
export const gekozenOndertitel = sporen => { const s = [...sporen].find(x => isOndertitel(x) && x.mode === 'showing'); return s ? spoorSleutel(s) : '' };

/**
 * Wat er midden in beeld staat: 'kanNiet', 'start', 'einde', 'klik', 'offline', 'fout', 'laden' of '' (niets: de film loopt of staat op pauze).
 * klik = de film wilde vanzelf beginnen, maar de browser wil eerst dat je klikt. laadt = de film staat stil omdat er niets meer klaarstaat; kapot = de
 * speler heeft het opgegeven; lang = het laden duurt te lang.
 * Zolang er nog film klaarstaat speelt hij door, ook als het laden al is mislukt. Een melding komt dus pas als het beeld echt stilstaat.
 */
export function midden({ manier, begonnen, einde, klik, laadt, online, kapot, lang }) {
  if (!manier) return 'kanNiet';
  if (!begonnen) return 'start';
  if (einde) return 'einde';
  if (klik) return 'klik';
  if (!laadt) return '';
  return !online ? 'offline' : kapot || lang ? 'fout' : 'laden';
}
