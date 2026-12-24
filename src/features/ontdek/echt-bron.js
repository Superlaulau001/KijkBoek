// Ontdek met echte makers en filmhuizen (flags.ontdekNieuw): wat core/gedeeld/ontdek.js ophaalt, in de vorm die de schermen
// kennen (dezelfde als demo/bron.js). Wat van de dag afhangt (voorbije vertoningen, loopt de week nog) rekenen we hier opnieuw
// uit: de bewaarde stand kan van gisteren zijn.
import { flags } from '../../flags.js';
import { onthoudenAccount } from '../../core/auth/index.js';
import { isBezoeker } from '../../core/bezoek.js';
import { bekendOntdek, haalOntdek, vergeetOntdek, beeldAdres } from '../../core/gedeeld/ontdek.js';
import { iso, toDate } from '../../core/format.js';
import { appDay } from '../../core/tijd.js';
import { maakGeduld } from '../../core/geduld.js';
import { lang, t } from '../../core/i18n/index.js';
import { META, want } from '../../core/tmdb/meta.js';

/** Minder filmhuizen dan dit is geen straat, en minder makers met een film geen pagina (de maker van de week telt mee): dan nog niet tonen. */
export const MIN_HUIZEN = 3, MIN_MAKERS = 4;
/** Na zo lang (ms) opnieuw ophalen als je Ontdek opent. Na een fout eerder, en steeds een beetje later (core/geduld.js). */
export const VERS_MS = 10 * 60e3, FOUT_MS = 60e3;

const vlagAan = () => !!(flags.ontdekNieuw && flags.accounts);
export const echtAan = () => vlagAan() && !!onthoudenAccount();
/** Is er op dit toestel nog nooit iets opgehaald? Dan weten we niet of er makers zijn. Ook vóór het inloggen: een link naar Ontdek werkt dan zodra je binnen bent.
 *  Wie rondkijkt zonder account krijgt ze niet: de server geeft de makers alleen aan wie is ingelogd. */
export const komtNog = () => vlagAan() && !isBezoeker() && !bekendOntdek();
const data = () => (echtAan() ? bekendOntdek()?.data : null);
/** Is er genoeg om te laten zien: een maker van de week, en daaronder andere makers (of met flags.filmhuizen een straat)? */
export const klaar = () => { const d = data(); return !!d && !!weekVan(d) && (flags.filmhuizen ? d.huizen.length >= MIN_HUIZEN : metFilm(d).length >= MIN_MAKERS) };

const zeg = x => (x ? x[lang()] ?? x.nl ?? '' : '');
const maandagVan = dag => { const d = toDate(dag); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return iso(d) };
const straks = (d, vandaag) => d.vertoningen.filter(v => v.datum >= vandaag);   // staan al op volgorde
const filmsVan = (d, id) => d.films.filter(f => f.maker_id === id);
const metFilm = d => d.makers.filter(m => filmsVan(d, m.id).length);
const weekVan = d => (d.week && d.makers.some(m => m.id === d.week.maker_id) && filmsVan(d, d.week.maker_id).length ? d.week : null);

const filmVorm = f => ({ id: f.id, titel: f.titel, min: f.minuten, zin: zeg(f.zin), beeld: beeldAdres(f.beeld), link: f.link || '' });
const makerVorm = (m, f) => ({ id: m.id, voornaam: m.voornaam, achternaam: m.achternaam, naam: `${m.voornaam} ${m.achternaam}`, oud: m.leeftijd, plaats: m.woonplaats || '',
  zegt: zeg(m.citaat), foto: beeldAdres(m.foto_klein || m.foto), link: m.link || '', film: filmVorm(f) });

/** Alles voor Ontdek, in de app-taal. Alleen aanroepen als klaar() waar is. */
export function haal(vandaag = appDay()) {
  const d = data(), komend = straks(d, vandaag), film = id => d.films.find(f => f.id === id), mens = id => d.makers.find(m => m.id === id);
  const metMaker = v => { const f = film(v.film_id), m = f && mens(f.maker_id); return m ? { ...v, maker: makerVorm(m, f) } : null };
  const programma = komend.map(metMaker).filter(Boolean);
  const huisVorm = (h, v) => ({ id: h.id, naam: h.naam, plaats: h.plaats, stoelen: zeg(h.stoelen), zin: zeg(h.zin), kort: zeg(h.kort), licht: beeldAdres(h.aan), donker: beeldAdres(h.uit),
    link: h.link || '', ...(v && { maker: v.maker, datum: v.datum, tijd: v.tijd, erbij: zeg(v.erbij), kaartjes: v.link || h.link || '' }) });
  // elk huis toont zijn eerstvolgende film; het hele programma staat eronder
  const huizen = d.huizen.map(h => huisVorm(h, programma.find(v => v.huis_id === h.id)));
  const agenda = programma.map(v => ({ v, plek: d.huizen.findIndex(h => h.id === v.huis_id) })).filter(x => x.plek >= 0).map(({ v, plek }) => ({ ...huisVorm(d.huizen[plek], v), plek }));

  const w = weekVan(d), m = mens(w.maker_id), eerst = agenda.find(h => h.maker.id === m.id);   // de film die nog ergens draait, anders de nieuwste
  const maker = eerst ? eerst.maker : makerVorm(m, filmsVan(d, m.id)[0]);
  return {
    echt: true, straat: { leeg: new URL('./beeld/leeg-aan.webp', import.meta.url).href, leegDonker: new URL('./beeld/leeg-uit.webp', import.meta.url).href }, huizen, agenda,
    makers: flags.filmhuizen ? agenda.map(h => h.maker).filter((x, i, l) => l.findIndex(y => y.id === x.id) === i) : metFilm(d).map(x => makerVorm(x, filmsVan(d, x.id)[0])),
    week: { maker, omslag: beeldAdres(m.foto), over: zeg(m.over), huis: eerst, loopt: w.maandag === maandagVan(vandaag), echt: true,
      vragen: (m.vragen || []).map(q => ({ vraag: zeg(q.vraag), antwoord: zeg(q.antwoord), tmdb: q.tmdb_id || 0 })) }
  };
}
/** Een film die een maker noemt: de titel en het posterpad van TMDB, zodra die er zijn. */
export function genoemd(id) { want(id, false); const m = META.get(id); return { titel: m?.t || '', pad: m?.p || '' } }

let bezig = false; const geduld = maakGeduld(FOUT_MS);
/** Ophalen als er nog niets is of als het te oud is. anders() alleen als er iets te tekenen is. */
export async function laadAlsNodig(anders, nu = Date.now()) {
  if (bezig || !echtAan() || nu - (bekendOntdek()?.at || 0) < VERS_MS || geduld.nog(nu)) return;
  bezig = true;
  const wie = onthoudenAccount()?.id, r = await haalOntdek();
  bezig = false; if (r.fout) geduld.mis(nu); else geduld.goed();
  if (onthoudenAccount()?.id !== wie) return vergeetEcht();   // intussen uitgelogd
  if (r.anders || (r.fout && komtNog())) anders();   // mislukt en er is nog niets: dan komt de melding er (wacht.js)
}
/** Mislukte de laatste keer? Dan straks nog eens (actions.js), over nogWachten ms. */
export const misGing = geduld.stuk, lukteNiet = geduld.stuk, nogWachten = geduld.nog;
/** Weer internet of terug in de app: na een fout niet wachten. */
export const probeerWeer = geduld.goed;
export function vergeetEcht() { geduld.goed(); vergeetOntdek() }
