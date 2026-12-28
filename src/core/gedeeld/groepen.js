// Groepen van vrienden (fase 2, blok S8a): via de serverfuncties van migratie 24. Een groep is een gesprek van soort 'groep':
// de lijst, de berichten en het versturen staan in chat.js. Online-first: niets op het toestel bewaard. De server beslist alles:
// alleen je eigen vrienden toevoegen, hoeveel leden erin passen (intern.groep_max), wat je van een lid mag zien, en wat alleen een beheerder mag.
// Alle functies geven {ok:true, ...} of {fout:'<soort>'}. Soorten van de server: zie VAN_SERVER. Verder: niet-beschikbaar,
// offline, server, onbekend.
import { of, veilig as veiligMet } from './rpc.js';

const VAN_SERVER = new Set(['niet-gevonden', 'geen-vriend', 'geen-beheerder', 'naam', 'leeg', 'vol', 'te-veel-groepen', 'te-veel-vandaag', 'niet-samen', 'geschorst', 'verborgen', 'jezelf', 'ongeldig']);
const veilig = (fn, bron) => veiligMet(fn, VAN_SERVER, bron);
/** Zoveel activiteit per pagina (de server staat 1–50 toe). */
export const PER_PAGINA = 30;

/** Een groep maken. id = crypto.randomUUID() van de app: hetzelfde verzoek nog eens geeft dezelfde groep. → {ok, id} */
export const maakGroep = ({ id, naam, leden }) => veilig(async c => ({ ok: true, id: of(await c.rpc('maak_groep', { id, naam, leden })) }));
/** Vrienden toevoegen (gebruikersnamen). → {ok, erbij} */
export const voegToe = (gesprek, namen) => veilig(async c => ({ ok: true, erbij: of(await c.rpc('voeg_toe', { gesprek, namen })) ?? 0 }));
export const haalWeg = (gesprek, naam) => veilig(async c => { of(await c.rpc('haal_weg', { gesprek, naam })); return { ok: true } });
export const hernoemGroep = (gesprek, naam) => veilig(async c => { of(await c.rpc('hernoem_groep', { gesprek, naam })); return { ok: true } });
export const maakBeheerder = (gesprek, naam) => veilig(async c => { of(await c.rpc('maak_beheerder', { gesprek, naam })); return { ok: true } });
export const verlaatGroep = gesprek => veilig(async c => { of(await c.rpc('verlaat_groep', { gesprek })); return { ok: true } });
/** Alleen voor jezelf; kan ook bij een gesprek met één vriend. */
export const demp = (gesprek, aan) => veilig(async c => { of(await c.rpc('demp', { gesprek, aan: !!aan })); return { ok: true } });

/** De leden: [{gebruikersnaam, weergavenaam, rol: 'lid' | 'beheerder', relatie, films_zichtbaar, goud}]. → {ok, leden} */
export const haalLeden = gesprek => veilig(async c => ({ ok: true, leden: of(await c.rpc('groep_leden', { gesprek })) || [] }));
/** Van elk lid de laatste kijkbeurt die jij mag zien (velden als in activiteit.js, zonder lijst). → {ok, zaal} */
export const haalZaal = gesprek => veilig(async c => ({ ok: true, zaal: (of(await c.rpc('groep_zaal', { gesprek })) || []).map(r => ({ ...r, soort: 'kijkbeurt' })) }));
/** Van elke groep alleen de laatst geziene film (migratie 46), voor de kaarten: in één vraag. → {ok, films: Map(groep → kijkbeurt als in haalZaal)} */
export const haalLaatste = ids => veilig(async c => ({ ok: true, films: new Map((of(await c.rpc('groepen_laatste', { wil: ids })) || []).map(({ gesprek, ...r }) => [gesprek, { ...r, soort: 'kijkbeurt' }])) }));
/** Eén pagina activiteit van de leden, nieuwste eerst (items als in activiteit.js). na = {id, moment}. → {ok, items, meer} */
export const haalGroepActiviteit = (gesprek, { na = null, aantal = PER_PAGINA } = {}) => veilig(async c => {
  const items = of(await c.rpc('groep_activiteit', { gesprek, voor_moment: na ? na.moment : null, voor_id: na ? na.id : null, aantal })) || [];
  return { ok: true, items, meer: items.length >= aantal };
});
/** Je groepen, voor 'Mijn gegevens downloaden': naam, je rol, gedempt, zelf gemaakt en sinds wanneer. → {ok, groepen} */
export const mijnGroepen = bron => veilig(async c => ({ ok: true, groepen: of(await c.rpc('mijn_groepen')) || [] }), bron);
