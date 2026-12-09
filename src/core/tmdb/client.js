// De enige plek die TMDB aanroept. Vóór de release gaat dit via een Supabase Edge Function.
import { TMDB } from '../../app.config.js';
import { regio } from '../settings.js';

/** App-sleutel uit .env (VITE_TMDB_KEY). Gebruikers vullen geen eigen sleutel meer in. */
const envKey = (import.meta.env && import.meta.env.VITE_TMDB_KEY) || '';
export const T = { key: envKey, bad: false };

/** Taal voor TMDB: altijd en-US, zodat titels Engels blijven. Beschrijvingen in de app-taal komen uit 'translations'. */
export const tmdbLang = () => TMDB.language;
/** Regio voor TMDB (bioscoop, streaming, planken): volgt de instelling, zie regio() in core/settings. */
export const tmdbRegion = regio;

export const isTmdb=id=>typeof id==='number'&&id>0&&id<1e9;
export async function tmdb(path,params={}){
  const u=new URL('https://api.themoviedb.org/3'+path);
  u.searchParams.set('api_key',T.key);
  if(!('language' in params))params={language:tmdbLang(),...params};
  for(const k in params)u.searchParams.set(k,params[k]);
  const r=await fetch(u);
  if(r.status===401){const e=new Error('sleutel');e.auth=true;throw e}
  if(!r.ok)throw new Error('http '+r.status);
  return r.json();
}
