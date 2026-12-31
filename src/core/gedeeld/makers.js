// Makers op Ontdek beheren (flags.makersBeheer): lezen, bewaren, plaatjes opsturen, plaatsen en weer weghalen. Alleen voor een beheerder; de server
// controleert dat bij elk verzoek zelf (RLS, migratie 25 en 26). Wat iedereen ziet haalt core/gedeeld/ontdek.js op.
// Alles gaat met id's en paden die het toestel vooraf kiest. Valt het internet weg, dan stuur je hetzelfde nog eens en staat er niets dubbel.
import { of, veilig as veiligMet } from './rpc.js';

const BAK = 'ontdek', GEEN = new Set();
/** De langste tekst per veld, zoals in de database. */
export const LENGTE = { voornaam: 40, achternaam: 60, woonplaats: 60, link: 500, citaat_nl: 240, citaat_en: 240, over_nl: 400, over_en: 400, titel: 100, zin_nl: 200, zin_en: 200, vraag_nl: 80, vraag_en: 80, antwoord_nl: 300, antwoord_en: 300 };
export const VRAGEN = 3;

/** Wat de server hier zelf zegt: je mag dit niet, of er klopt iets niet aan wat je stuurt. */
function eigenFout(e) {
  const code = String(e?.code || ''), status = String(e?.statusCode || e?.status || '');
  return code === '42501' || status === '403' ? 'geen-toegang' : /^(23514|23502|22\w{3})$/.test(code) || status === '415' ? 'ongeldig' : status === '413' ? 'te-groot' : null;
}
const veilig = (fn, bron) => veiligMet(async c => {
  try { return await fn(c) } catch (e) { const fout = eigenFout(e); if (fout) return { fout }; throw e }
}, GEEN, bron);
/** Wijzigen of weghalen wat er niet is (of wat je niet mag zien), geeft bij de server geen fout maar nul rijen. */
const geraakt = r => { if (!of(r)?.length) throw Object.assign(new Error('niets gewijzigd'), { code: '42501' }) };

const nieuwste = (a, b) => (a.created_at < b.created_at ? 1 : -1);
/** Een rij van de server → een maker met zijn film en zijn vragen. Heeft hij meer films, dan de nieuwste: die staat ook op Ontdek. */
export function naarMaker({ maker_vragen: vragen, makers_items: films, ...m }) {
  const rij = [...(films || [])].sort(nieuwste);
  return { ...m, film: rij.find(f => f.gepubliceerd) || rij[0] || null, vragen: [...(vragen || [])].sort((a, b) => a.nr - b.nr), opOntdek: !!m.gepubliceerd && rij.some(f => f.gepubliceerd) };
}
/** Alle makers (nieuwste eerst) en wie wanneer maker van de week is. → {ok, makers, weken: [{maandag, maker_id}]} of {fout} */
export const haalMakers = bron => veilig(async c => {
  const [m, w] = await Promise.all([c.from('makers').select('*,maker_vragen(*),makers_items(*)').order('created_at', { ascending: false }), c.from('maker_weken').select('maandag,maker_id').order('maandag')]);
  return { ok: true, makers: of(m).map(naarMaker), weken: of(w) };
}, bron);

/** Een nieuwe naam voor een plaatje. Altijd een andere: een plaatje dat vervangen is ruimt de server zelf op (migratie 26). map: 'makers' of 'films'. */
export const nieuwPad = (map, type) => `${map}/${crypto.randomUUID()}.${type === 'image/webp' ? 'webp' : 'jpg'}`;
/** Een plaatje in de openbare bak zetten. Pas doen als de toestemming er is: wie het adres kent, kan het meteen zien. Staat het er al (het antwoord van
 *  de vorige poging kwam niet aan), dan is het ook goed. → {ok} of {fout} */
export const stuurBeeld = (pad, blob, bron) => veilig(async c => {
  const { error } = await c.storage.from(BAK).upload(pad, blob, { contentType: blob.type, cacheControl: '31536000' });
  if (error && String(error.statusCode) !== '409') throw error;
  return { ok: true };
}, bron);

const kies = (o, velden) => Object.fromEntries(velden.map(k => [k, o[k] ?? null]));
const VAN_MAKER = ['id', 'voornaam', 'achternaam', 'leeftijd', 'woonplaats', 'link', 'foto', 'foto_klein', 'citaat_nl', 'citaat_en', 'over_nl', 'over_en', 'toestemming_op'];
const VAN_FILM = ['id', 'titel', 'minuten', 'zin_nl', 'zin_en', 'beeld', 'link'], VAN_VRAAG = ['vraag_nl', 'vraag_en', 'antwoord_nl', 'antwoord_en', 'tmdb_id'];
/** Een maker bewaren, met zijn film (ook als de titel nog moet komen; bestaat = hij staat al op de server) en zijn vragen. Of hij op Ontdek staat, verandert hier niet van. → {ok} of {fout} */
export const bewaarMaker = (m, bron) => veilig(async c => {
  of(await c.from('makers').upsert(kies(m, VAN_MAKER)));
  if (m.film?.bestaat || VAN_FILM.some(k => k !== 'id' && m.film?.[k])) of(await c.from('makers_items').upsert({ ...kies(m.film, VAN_FILM), maker_id: m.id, toestemming_op: m.toestemming_op }));
  const vragen = (m.vragen || []).slice(0, VRAGEN).map((v, i) => ({ maker_id: m.id, nr: i + 1, ...kies(v, VAN_VRAAG) }));
  if (vragen.length) of(await c.from('maker_vragen').upsert(vragen));
  of(await c.from('maker_vragen').delete().eq('maker_id', m.id).gt('nr', vragen.length));
  return { ok: true };
}, bron);

/** Op Ontdek zetten: eerst de film, dan de maker. Pas met die laatste stap ziet iedereen hem, dus er staat nooit iets half. → {ok} of {fout} */
export const plaatsMaker = (m, bron) => veilig(async c => {
  geraakt(await c.from('makers_items').update({ gepubliceerd: true }).eq('id', m.film.id).select('id'));
  geraakt(await c.from('makers').update({ gepubliceerd: true }).eq('id', m.id).select('id'));
  return { ok: true };
}, bron);
/** Van Ontdek halen; alles blijft bewaard. → {ok} of {fout} */
export const haalVanOntdek = (id, bron) => veilig(async c => { geraakt(await c.from('makers').update({ gepubliceerd: false }).eq('id', id).select('id')); return { ok: true } }, bron);
/** Alles van een maker weg, ook zijn film, vragen en weken. De plaatjes ruimt de server binnen een uur op. Was hij al weg, dan is het ook goed. → {ok} of {fout} */
export const verwijderMaker = (id, bron) => veilig(async c => { of(await c.from('makers').delete().eq('id', id)); return { ok: true } }, bron);
/** Wie is maker van de week vanaf deze maandag? id null = niemand (dan blijft die van de week ervoor staan). → {ok} of {fout} */
export const zetWeek = (maandag, id, bron) => veilig(async c => {
  of(id ? await c.from('maker_weken').upsert({ maandag, maker_id: id }) : await c.from('maker_weken').delete().eq('maandag', maandag));
  return { ok: true };
}, bron);
