// Zet TMDB-antwoorden om naar de compacte vorm die de app bewaart.
import { tmdbRegion } from './client.js';
import { moetVerversen } from './bewaar.js';

// at: ophaaldatum (6-maandenregel). Via de Edge Function staat in _at wanneer de server het bij TMDB ophaalde: dan telt die.
const ophaal=j=>(Number.isFinite(j._at)&&j._at>0&&j._at<=Date.now()?j._at:Date.now());
export const metaOf=j=>({id:j.id,t:j.title||j.original_title||'',ot:j.original_title||'',y:(j.release_date||'').slice(0,4),p:j.poster_path||'',b:j.backdrop_path||'',va:Math.round((j.vote_average||0)*10)/10,vc:j.vote_count||0,at:ophaal(j)});
export function fullOf(j){
  const m=metaOf(j);m.full=1;m.rt=j.runtime||0;m.g=(j.genres||[]).map(g=>g.name);m.ov=j.overview||'';
  if(j.origin_country)m.land=j.origin_country[0]||'';   // land van herkomst ('NL'), '' = TMDB weet het niet; ontbreekt = opgehaald toen de server het nog niet meegaf
  if(j.translations)m.ovt={en:j.overview||'',nl:nlBeschrijving(j.translations)};   // beide talen: wisselen haalt niets opnieuw op
  const cr=j.credits||{};
  m.dir=(cr.crew||[]).filter(c=>c.job==='Director').map(c=>[c.id,c.name,c.profile_path||'']);
  m.cast=(cr.cast||[]).slice(0,10).map(c=>[c.id,c.name,c.character||'',c.profile_path||'']);
  const nl=((j['watch/providers']||{}).results||{})[tmdbRegion()]||{};
  const pv=a=>(a||[]).slice().sort((x,y)=>(x.display_priority||0)-(y.display_priority||0)).map(p=>[p.provider_id,p.provider_name,p.logo_path]);
  m.wp={link:nl.link||'',flat:pv(nl.flatrate),free:pv([...(nl.free||[]),...(nl.ads||[])]),rent:pv(nl.rent),buy:pv(nl.buy)};m.wpr=tmdbRegion();   // voor welke regio wp geldt
  const v=((j.videos||{}).results||[]).filter(v=>v.site==='YouTube');
  const tr=v.find(v=>v.type==='Trailer'&&v.official)||v.find(v=>v.type==='Trailer')||v.find(v=>v.type==='Teaser');m.tr=tr?tr.key:'';
  const recs=((j.recommendations||{}).results||[]).filter(r=>!r.adult).slice(0,12).map(r=>metaOf({...r,_at:j._at}));m.rec=recs.map(r=>r.id);   // aanraders: zelfde ophaaldatum als het antwoord
  m.recs=recs.map(r=>({id:r.id,t:r.t,y:r.y,p:r.p}));   // klein, om ze zonder internet te tonen (meta.js aanraders)
  return {m,recs};
}

/** Nederlandse beschrijving uit TMDB-translations: nl-NL, anders een andere nl (bijv. nl-BE), anders ''. */
export function nlBeschrijving(tr){
  const l=(tr&&tr.translations)||[];
  const heeft=x=>x.iso_639_1==='nl'&&x.data&&x.data.overview;   // een vertaling kan alleen een titel hebben
  const nl=l.find(x=>heeft(x)&&x.iso_3166_1==='NL')||l.find(heeft);
  return (nl&&nl.data&&nl.data.overview)||'';
}

/** Beschrijving van film m in `taal` ('nl'/'en'), met Engels als terugval. Titels blijven altijd Engels. */
export const beschrijving=(m,taal)=>(m&&((m.ovt&&(m.ovt[taal]||m.ovt.en))||m.ov))||'';

/**
 * Zijn de gegevens van m goed genoeg, of moet de film (opnieuw) worden opgehaald?
 * full: ook details nodig; urgent: de gebruiker opent de film nu.
 * Opnieuw bij openen: ouder dan een week, of een oud record zonder beide beschrijvingen terwijl de app niet Engels is.
 * Altijd opnieuw: streaminggegevens van een andere regio (oude records zonder wpr zijn voor NL opgehaald),
 * en (6-maandenregel) records die tussen 120 en 150 dagen oud zijn, gespreid per film (core/tmdb/bewaar.js).
 */
export function isGenoeg(m,{full,urgent,taal,regio='NL',nu=Date.now()}){
  if(!m)return false;
  if(moetVerversen(m,m.id,nu))return false;
  if(!full)return true;
  if(!m.full||m.b===undefined)return false;
  if((m.wpr||'NL')!==regio)return false;
  if(urgent&&nu-(m.at||0)>7*864e5)return false;
  if(urgent&&taal!=='en'&&m.ovt===undefined)return false;
  return true;
}
