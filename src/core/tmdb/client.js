// De enige plek die TMDB aanroept. Vóór de release gaat dit via een Supabase Edge Function.
import { TMDB } from '../../app.config.js';
import { regio } from '../settings.js';
import { IMG } from './images.js';
import { maakGeheugen } from './geheugen.js';
import { maakRem } from './rem.js';

const API = 'https://api.themoviedb.org';

/** App-sleutel uit .env (VITE_TMDB_KEY). Gebruikers vullen geen eigen sleutel meer in. */
const envKey = (import.meta.env && import.meta.env.VITE_TMDB_KEY) || '';
export const T = { key: envKey, bad: false };

/** Taal voor TMDB: altijd en-US, zodat titels Engels blijven. Beschrijvingen in de app-taal komen uit 'translations'. */
export const tmdbLang = () => TMDB.language;
/** Regio voor TMDB (bioscoop, streaming, planken): volgt de instelling, zie regio() in core/settings. */
export const tmdbRegion = regio;

/** Verbinding met TMDB en de posterserver alvast opbouwen: de eerste lijst na het openen komt dan sneller.
 *  (API via fetch = CORS, dus crossorigin; posters via <img> zonder.) */
export function voorverbind(doc = globalThis.document) {
  if (!doc || !doc.head) return;
  for (const [href, cors] of [[API, true], [new URL(IMG).origin, false]]) {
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

export const isTmdb=id=>typeof id==='number'&&id>0&&id<1e9;
/** GET naar TMDB. Lijsten e.d. komen 15 minuten uit het korte geheugen (core/tmdb/geheugen.js);
 *  geheugen:false voor grote losse filmrecords die meta.js zelf al bewaart. */
export async function tmdb(path,params={},{geheugen:bewaar=true}={}){
  const u=new URL(API+'/3'+path);
  u.searchParams.set('api_key',T.key);
  if(!('language' in params))params={language:tmdbLang(),...params};
  for(const k in params)u.searchParams.set(k,params[k]);
  const laad=async()=>{
    bezig++;
    try{
      let r;
      // geen verbinding e.d.: tijdelijk (later opnieuw proberen), niet 'deze film bestaat niet'
      try{r=await rem(()=>fetch(u))}catch(e){e.tijdelijk=true;throw e}
      if(r.status===401){const e=new Error('sleutel');e.auth=true;throw e}
      if(!r.ok){const e=new Error('http '+r.status);e.status=r.status;e.tijdelijk=r.status===429||r.status>=500;throw e}
      return await r.json();
    }finally{bezig--}
  };
  return bewaar?geheugen.haal(u.toString(),laad):laad();
}
