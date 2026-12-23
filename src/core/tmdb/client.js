// De enige plek die TMDB aanroept. Met flags.tmdbServer (en ingelogd) gaat alles via de Supabase Edge Function tmdb:
// de sleutel staat dan alleen op de server. Anders rechtstreeks met de app-sleutel uit .env (alleen tijdens het bouwen).
import { TMDB } from '../../app.config.js';
import { flags } from '../../flags.js';
import { regio } from '../settings.js';
import { onthoudenAccount, supabase } from '../auth/index.js';
import { SUPABASE } from '../auth/project.js';
import { IMG } from './images.js';
import { maakGeheugen } from './geheugen.js';
import { maakRem } from './rem.js';
import { maakBundel } from './bundel.js';
import { haalMetLimiet, LIMIET } from '../netwerk.js';
import { punt, wacht, tel } from '../meting/index.js';

const API = 'https://api.themoviedb.org';
const FUNCTIE = SUPABASE.url + '/functions/v1/tmdb';

/** App-sleutel uit .env (VITE_TMDB_KEY), alleen voor rechtstreeks en ALLEEN op de testserver op de Mac (npm run dev/telefoon,
 *  de rooktest). In een build (npm run build/ios) is DEV false en valt de sleutel eruit: daar gaat alles via de server. */
const envKey = (import.meta.env && import.meta.env.DEV && import.meta.env.VITE_TMDB_KEY) || '';
/** T.key: is TMDB beschikbaar? (features kijken daarnaar). Via de server is er geen sleutel in de app, dan 'server'.
 *  T.bad: TMDB weigert de sleutel (meta.js keyBad). */
export const T = { key: flags.tmdbUit ? '' : envKey || (flags.tmdbServer ? 'server' : ''), bad: false };

/** Kan iemand zonder account filmgegevens zien? Alleen op de testserver. Online niet: de Edge Function wil een sessie, en dat blijft zo tot TMDB
 *  schriftelijk ja zegt tegen filmgegevens zonder inloggen (docs/plan-website.md). Rondkijken zonder account hangt hieraan (core/bezoek.js). */
export const tmdbZonderAccount = () => !!envKey;

/** Taal voor TMDB: altijd en-US, zodat titels Engels blijven. Beschrijvingen in de app-taal komen uit 'translations'. */
export const tmdbLang = () => TMDB.language;
/** Regio voor TMDB (bioscoop, streaming, planken): volgt de instelling, zie regio() in core/settings. */
export const tmdbRegion = regio;

/** Via de Edge Function? Alleen met de vlag en een ingelogd account (de functie wil een sessie). */
export const viaServer = () => flags.tmdbServer && flags.accounts && !!onthoudenAccount();

/** Kan er nu iets bij TMDB gehaald worden? Via de server pas na het inloggen: probeer je het ervoor, dan telt dat maar als mislukt. */
export const kanTmdb = () => !!T.key && !T.bad && (!!envKey || viaServer());

/** Verbinding met TMDB (of de server) en de posterserver alvast opbouwen: de eerste lijst na het openen komt dan sneller.
 *  (API via fetch = CORS, dus crossorigin; posters via <img> zonder.) */
export function voorverbind(doc = globalThis.document) {
  if (!doc || !doc.head) return;
  const api = flags.tmdbServer ? new URL(SUPABASE.url).origin : API;
  for (const [href, cors] of [[api, true], [new URL(IMG).origin, false]]) {
    if (doc.head.querySelector(`link[rel="preconnect"][href="${href}"]`)) continue;
    const l = doc.createElement('link'); l.rel = 'preconnect'; l.href = href; if (cors) l.crossOrigin = 'anonymous';
    doc.head.appendChild(l);
  }
}
voorverbind();

const geheugen = maakGeheugen();
const rem = maakRem();   // hooguit 6 tegelijk; bij 429 wachten en opnieuw (core/tmdb/rem.js)

let bezig = 0;
/** Aantal TMDB-aanvragen dat nu loopt (de rooktest wacht tot dit 0 is, zie meta.js tmdbRustig). */
export const tmdbBezig = () => bezig;

const fout = (tekst, extra) => Object.assign(new Error(tekst), extra);

/** Eén aanroep van de Edge Function met een bundel verzoeken → lijst antwoorden {status, data, at} of {status, fout}. */
async function stuurBundel(verzoeken) {
  tel('tmdb bundels'); tel('tmdb verzoeken', verzoeken.length);
  let token = null, klaar = wacht('token');   // opstartmeting: eerst supabase-js laden en de sessie (soms verversen)
  try { token = await (await supabase()).toegangsToken() } catch (e) { token = null }
  klaar();
  if (!token) throw fout('niet ingelogd', { tijdelijk: true });
  // 'eenvoudig' verzoek (text/plain, sessie in de body, geen eigen headers): geen preflight, dus een rondje minder
  // met een tijdslimiet: een verzoek dat blijft hangen, hield anders zijn plek in de rem (en 20 films) voor altijd bezet
  const vraag = met => rem(() => haalMetLimiet(FUNCTIE, { method: 'POST', body: JSON.stringify({ token: met, verzoeken }), headers: { 'Content-Type': 'text/plain' } }, LIMIET.tmdb));
  let r;
  punt('tmdb verstuurd'); klaar = wacht('tmdb server');
  try {
    r = await vraag(token);
    if (r.status === 401) { const nieuw = await (await supabase()).nieuweCode(token); if (nieuw) r = await vraag(nieuw) }   // sessie afgekeurd: één keer verversen
  } catch (e) { e.tijdelijk = true; throw e }
  klaar(); punt('tmdb antwoord');
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    if (j.fout === 'tmdb-uit') { import('./noodknop.js').then(n => n.wisTmdbGegevens()).catch(() => {}); throw fout('tmdb uit', { status: r.status, uit: true }) }
    throw fout('server ' + r.status, { status: r.status, tijdelijk: true });
  }
  // Het antwoord kan halverwege afbreken (app even weg, ander netwerk): dat is tijdelijk, niet '20 films bestaan niet'.
  const j = await r.json().catch(() => null);
  if (!j || !Array.isArray(j.antwoorden)) throw fout('antwoord onvolledig', { tijdelijk: true });
  return j.antwoorden;
}
const bundel = maakBundel({ stuur: stuurBundel });

/** Via de server: het antwoord krijgt _at mee, de ophaaldatum bij TMDB (de 6-maandenregel telt vanaf daar, zie map.js). */
async function haalViaServer(pad, params) {
  const tekst = {}; for (const k in params) tekst[k] = String(params[k]);   // zoals in een URL (rechtstreeks)
  const a = await bundel({ pad, params: tekst });
  if (a.status === 200) {
    const d = a.data;
    if (!d || typeof d !== 'object') throw fout('leeg antwoord', { tijdelijk: true });
    if (!Array.isArray(d) && a.at) d._at = a.at;
    return d;
  }
  throw fout('http ' + a.status, { status: a.status, tijdelijk: a.status === 429 || a.status >= 500 });
}

async function haalRechtstreeks(pad, params) {
  // geen sleutel in de app: dan kan het alleen via de server, dus na het inloggen (tijdelijk, geen 'sleutel kapot')
  if (!envKey) throw fout('niet ingelogd', { tijdelijk: true });
  const u = new URL(API + '/3' + pad);
  u.searchParams.set('api_key', envKey);
  for (const k in params) u.searchParams.set(k, params[k]);
  let r;
  // geen verbinding e.d.: tijdelijk (later opnieuw proberen), niet 'deze film bestaat niet'
  try { r = await rem(() => haalMetLimiet(u, {}, LIMIET.tmdb)) } catch (e) { e.tijdelijk = true; throw e }
  if (r.status === 401) throw fout('sleutel', { auth: true });
  if (!r.ok) throw fout('http ' + r.status, { status: r.status, tijdelijk: r.status === 429 || r.status >= 500 });
  try { return await r.json() } catch (e) { throw fout('antwoord onvolledig', { tijdelijk: true }) }   // halverwege afgebroken
}

export const isTmdb=id=>typeof id==='number'&&id>0&&id<1e9;
/** GET naar TMDB. Lijsten e.d. komen 15 minuten uit het korte geheugen (core/tmdb/geheugen.js);
 *  geheugen:false voor grote losse filmrecords die meta.js zelf al bewaart. */
export async function tmdb(path,params={},{geheugen:bewaar=true}={}){
  if(flags.tmdbUit)throw fout('tmdb uit',{uit:true});   // noodknop (core/tmdb/noodknop.js)
  if(!('language' in params))params={language:tmdbLang(),...params};
  const server=viaServer();
  const sleutel=path+'?'+new URLSearchParams(Object.entries(params).map(([k,v])=>[k,String(v)])).toString();
  const laad=async()=>{
    bezig++;
    try{return await (server?haalViaServer(path,params):haalRechtstreeks(path,params))}
    finally{bezig--}
  };
  return bewaar?geheugen.haal(sleutel,laad):laad();
}
