// Ontdek met echte inhoud (fase 3, flags.ontdekNieuw): makers, filmhuizen en het programma, in één keer via de serverfunctie
// ontdek() (migratie 25). Die geeft alleen wat gepubliceerd is. Iedereen krijgt hetzelfde, dus hier staat niets over jou in.
// De laatste stand blijft op het toestel (kb-ontdek), zodat Ontdek ook zonder internet iets toont. Hooguit 30 dagen: trekt een
// maker zijn toestemming in, dan blijft hij ook op een toestel dat lang niet online was niet eindeloos staan.
import { cacheGet, cacheSet, cacheDel } from '../cache.js';
import { SUPABASE } from '../auth/project.js';
import { of, veilig as veiligMet } from './rpc.js';

export const SLEUTEL = 'kb-ontdek', BEWAAR_MS = 30 * 864e5;
const LIJSTEN = ['makers', 'films', 'huizen', 'vertoningen'];
const goed = d => !!d && typeof d === 'object' && LIJSTEN.every(k => Array.isArray(d[k]));

let geheugen;   // undefined = nog niet van het toestel gelezen, null = niets bekend
/** De laatst opgehaalde stand: {at, data}, of null. */
export function bekendOntdek(nu = Date.now()) {
  if (geheugen === undefined) { const v = cacheGet(SLEUTEL); geheugen = v && goed(v.data) ? v : null }
  if (geheugen && !(nu - geheugen.at < BEWAAR_MS)) vergeetOntdek();
  return geheugen;
}
/** Alles ophalen en bewaren. → {ok, anders: is er iets veranderd} of {fout} */
export const haalOntdek = bron => veiligMet(async c => {
  const data = of(await c.rpc('ontdek'));
  if (!goed(data)) return { fout: 'onbekend' };
  const was = bekendOntdek(), anders = !was || JSON.stringify(was.data) !== JSON.stringify(data);
  geheugen = { at: Date.now(), data }; cacheSet(SLEUTEL, geheugen);
  return { ok: true, anders };
}, new Set(), bron);
/** Bij uitloggen, en als de stand te oud is. */
export function vergeetOntdek() { geheugen = null; cacheDel(SLEUTEL) }

/** Het adres van een plaatje in de openbare bak 'ontdek' (migratie 26). '' bij geen of een raar pad. */
export const beeldAdres = pad => (/^[a-z0-9][a-z0-9/_-]*\.(webp|jpg|png)$/.test(pad || '') ? `${SUPABASE.url}/storage/v1/object/public/ontdek/${pad}` : '');
