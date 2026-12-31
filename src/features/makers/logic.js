// Makers op Ontdek zetten (flags.makersBeheer), alleen voor een beheerder. Hier staat wat er op de server is (stand), en waar je nog mee bezig bent
// (werkstukken): veeg je het scherm per ongeluk weg, dan gaat 'Maker toevoegen' verder waar je was. Niets daarvan komt op het toestel te staan.
import { flags } from '../../flags.js';
import { onthoudenAccount } from '../../core/auth/index.js';
import { appWeek, appDay } from '../../core/tijd.js';
import { bezigMet } from '../../core/rust.js';
import { sluitBeeld } from '../../core/beeld.js';
import { haalOntdek, beeldAdres } from '../../core/gedeeld/ontdek.js';
import { haalMakers, bewaarMaker, plaatsMaker, haalVanOntdek, verwijderMaker, zetWeek, stuurBeeld, nieuwPad, VRAGEN } from '../../core/gedeeld/makers.js';
import { isBeheerder } from '../beheer/logic.js';
import { vrijeWeken, weekRijen, weekVan, opDeFoto } from './weken.js';

/** Mag deze persoon hier komen? herteken() als dat pas later bekend is. */
export const magHier = herteken => !!flags.makersBeheer && isBeheerder(herteken);

let s = { makers: null, weken: [], fout: null }, wie = null, loopt = false;
const werkstukken = new Map();   // id (of 'nieuw') → de maker waar je mee bezig bent
const vanNu = () => { const id = onthoudenAccount()?.id ?? null; if (id !== wie) { vergeetMakers(); wie = id } };
export function vergeetMakers() { werkstukken.forEach(ruim); werkstukken.clear(); s = { makers: null, weken: [], fout: null }; loopt = false }
bezigMet(() => loopt || [...werkstukken.values()].some(m => m.gewijzigd));

/** → {makers (null = nog niet geladen), weken, fout} */
export const stand = () => { vanNu(); return s };
/** Alles opnieuw ophalen. Mislukt het, dan blijft staan wat er al was. */
export async function laad() {
  vanNu(); const van = wie, r = await haalMakers(); if (van !== (onthoudenAccount()?.id ?? null)) return;
  s = r.ok ? { makers: r.makers, weken: r.weken, fout: null } : { ...s, fout: r.fout };
}
export const dezeWeek = () => appWeek(Date.now());
export const weken = () => weekRijen({ makers: s.makers || [], weken: s.weken }, dezeWeek());
export const vrij = () => vrijeWeken(s, dezeWeek());
export const eigenWeek = id => weekVan(s, id, dezeWeek());
export const makerMet = id => (s.makers || []).find(m => m.id === id) || null;
export const opOntdek = () => (s.makers || []).filter(m => m.opOntdek);
/** Staat er deze week iemand op de grote foto? Anders blijft Ontdek leeg. */
export const heeftWeek = () => !!opDeFoto({ makers: s.makers || [], weken: s.weken }, dezeWeek());

// ---------- een maker invullen ----------
const TEKST = ['voornaam', 'achternaam', 'leeftijd', 'woonplaats', 'link', 'citaat_nl', 'citaat_en', 'over_nl', 'over_en'], FILMTEKST = ['titel', 'minuten', 'zin_nl', 'zin_en'], VRAAGTEKST = ['vraag_nl', 'antwoord_nl', 'vraag_en', 'antwoord_en'];
const tekst = (o, velden) => Object.fromEntries(velden.map(k => [k, o?.[k] == null ? '' : String(o[k])]));
/** Een maker in de vorm van het formulier: overal tekst. beelden: wat je net koos en nog niet is opgestuurd, {blob, url, pad, klaar}. */
export function maakWerkstuk(m) {
  return { ...m, ...tekst(m, TEKST), id: m?.id || crypto.randomUUID(), nieuw: !m, gewijzigd: false, toestemming_op: m?.toestemming_op || '', gekregen: m?.toestemming_op, beelden: {},
    film: { ...m?.film, ...tekst(m?.film, FILMTEKST), id: m?.film?.id || crypto.randomUUID() }, vragen: Array.from({ length: VRAGEN }, (_, i) => ({ ...m?.vragen?.[i], ...tekst(m?.vragen?.[i], VRAAGTEKST) })) };
}
/** Verder met wat je al invulde, of opnieuw beginnen. id leeg = een nieuwe maker. */
export function werkstuk(id) {
  vanNu(); const k = id || 'nieuw'; if (!werkstukken.get(k)?.gewijzigd) werkstukken.set(k, maakWerkstuk(id ? makerMet(id) : null));
  return werkstukken.get(k);
}
export const half = () => { vanNu(); return werkstukken.get('nieuw')?.gewijzigd ? werkstukken.get('nieuw') : null };
function ruim(m) { Object.values(m.beelden).forEach(sluitBeeld) }
export function gooiWeg(m) { const k = m.nieuw ? 'nieuw' : m.id; if (werkstukken.get(k) === m) werkstukken.delete(k); ruim(m) }
/** veld: 'voornaam', 'film.titel' of 'vragen.0.vraag_nl'. */
export function zetVeld(m, veld, waarde) {
  const delen = veld.split('.'), laatste = delen.pop(), o = delen.reduce((x, k) => x[k], m);
  if (o[laatste] === waarde) return; o[laatste] = waarde; m.gewijzigd = true;
}
export const zetToestemming = (m, aan) => zetVeld(m, 'toestemming_op', aan ? m.gekregen || appDay() : '');
/** soort: 'foto', 'foto_klein' of 'beeld' (uit de film). */
export function zetBeeld(m, soort, beeld) { sluitBeeld(m.beelden[soort]); m.beelden[soort] = beeld; m.gewijzigd = true }
/** Het adres van een plaatje: wat je net koos, anders wat er op de server staat. */
export const beeldVan = (m, soort) => m.beelden?.[soort]?.url || beeldAdres(soort === 'beeld' ? m.film?.beeld : m[soort]);

// ---------- klopt het? ----------
const schoon = v => String(v ?? '').trim();
/** Een adres zoals mensen het opschrijven → met https:// ervoor. */
export const maakLink = v => { const l = schoon(v).replace(/^http:\/\//i, 'https://'); return !l || /^https:\/\//i.test(l) ? l.replace(/^https/i, 'https') : 'https://' + l };
const getal = v => (/^\d{1,3}$/.test(schoon(v)) ? +schoon(v) : NaN), buiten = (v, min, max) => !!schoon(v) && !(getal(v) >= min && getal(v) <= max);
/** Wat er nog moet voordat hij op Ontdek kan, in de volgorde van het scherm. */
export const mist = m => [['toestemming', m.toestemming_op], ['foto', beeldVan(m, 'foto')], ['voornaam', schoon(m.voornaam)], ['achternaam', schoon(m.achternaam)], ['citaat', schoon(m.citaat_nl)],
  ['beeld', beeldVan(m, 'beeld')], ['minuten', schoon(m.film.minuten)], ['titel', schoon(m.film.titel)]].filter(([, x]) => !x).map(([k]) => k);
/** Wat er niet klopt: dan weigert de server het. → 'leeftijd' | 'minuten' | 'link' | 'vraag' | '' */
export function klopt(m) {
  if (buiten(m.leeftijd, 16, 120)) return 'leeftijd';
  if (buiten(m.film.minuten, 1, 600)) return 'minuten';
  if (maakLink(m.link) && !/^https:\/\/[^\s.]+\.\S+$/.test(maakLink(m.link))) return 'link';
  return m.vragen.some(v => !schoon(v.vraag_nl) !== !schoon(v.antwoord_nl) || (!schoon(v.vraag_nl) && (schoon(v.vraag_en) || schoon(v.antwoord_en)))) ? 'vraag' : '';
}
/** Kan hij bewaard worden voor later? Daarvoor zijn de toestemming en de naam genoeg. Staat hij al op Ontdek, dan moet hij compleet blijven. */
export const kanLater = m => !m.opOntdek && !klopt(m) && !mist(m).some(k => ['toestemming', 'voornaam', 'achternaam'].includes(k));

/** Het formulier → wat de server krijgt: lege velden worden null, en lege vragen gaan niet mee. */
export function voorServer(m) {
  const leeg = (o, velden) => Object.fromEntries(velden.map(k => [k, schoon(o[k]) || null])), n = v => (schoon(v) ? getal(v) : null);
  return { ...leeg(m, TEKST), id: m.id, leeftijd: n(m.leeftijd), link: maakLink(m.link) || null, foto: m.foto || null, foto_klein: m.foto_klein || null, toestemming_op: m.toestemming_op,
    film: { ...leeg(m.film, FILMTEKST), id: m.film.id, minuten: n(m.film.minuten), beeld: m.film.beeld || null, link: m.film.link || null, bestaat: !!m.film.created_at },
    vragen: m.vragen.filter(v => schoon(v.vraag_nl)).map(v => ({ ...leeg(v, VRAAGTEKST), tmdb_id: v.tmdb_id || null })) };
}

// ---------- opsturen ----------
/** De plaatjes die nog niet zijn opgestuurd. Elk plaatje houdt zijn naam, dus na een storing nog eens proberen geeft niets dubbel. → {fout} of niets */
async function stuurBeelden(m) {
  if (!m.toestemming_op) return { fout: 'toestemming' };   // een plaatje in de bak is meteen voor iedereen te openen
  for (const [soort, beeld] of Object.entries(m.beelden)) {
    if (!beeld.klaar) { beeld.pad ||= nieuwPad(soort === 'beeld' ? 'films' : 'makers', beeld.blob.type); const r = await stuurBeeld(beeld.pad, beeld.blob); if (r.fout) return r; beeld.klaar = true }
    if (soort === 'beeld') m.film.beeld = beeld.pad; else m[soort] = beeld.pad;
  }
}
/** Na een wijziging: de lijst opnieuw, en ook wat Ontdek op dit toestel had bewaard. Anders zie je je eigen maker daar pas later. */
async function naWijziging() { await Promise.all([laad(), flags.ontdekNieuw && haalOntdek()]) }
async function metSlot(werk) {
  if (loopt) return { fout: 'bezig' };
  loopt = true; try { const r = await werk(); if (r.ok) await naWijziging(); return r } finally { loopt = false }
}
/**
 * Bewaren, en met plaatsen ook op Ontdek zetten. week: de maandag waarop hij maker van de week wordt, of ''. Eerst de plaatjes, dan de rest, en pas als
 * laatste zichtbaar: gaat er onderweg iets mis, dan ziet niemand iets halfs. → {ok} of {fout}
 */
export const slaOp = (m, { plaatsen = false, week = '' } = {}) => metSlot(async () => {
  const nee = plaatsen && mist(m).length ? 'onaf' : klopt(m); if (nee) return { fout: nee };
  for (const stap of [() => stuurBeelden(m), () => bewaarMaker(voorServer(m)), week && (() => zetWeek(week, m.id)), plaatsen && (() => plaatsMaker(m))]) { const r = stap && await stap(); if (r?.fout) return r }
  gooiWeg(m); return { ok: true };
});
export const vanOntdek = m => metSlot(async () => { const r = await haalVanOntdek(m.id); if (r.ok) m.opOntdek = false; return r });
export const verwijder = m => metSlot(async () => { const r = await verwijderMaker(m.id); if (r.ok) gooiWeg(m); return r });
export const kiesWeek = (maandag, id) => metSlot(() => zetWeek(maandag, id));
