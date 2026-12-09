// Zet TMDB-antwoorden om naar de compacte vorm die de app bewaart.
import { tmdbRegion } from './client.js';

export const metaOf=j=>({id:j.id,t:j.title||j.original_title||'',ot:j.original_title||'',y:(j.release_date||'').slice(0,4),p:j.poster_path||'',b:j.backdrop_path||'',va:Math.round((j.vote_average||0)*10)/10,vc:j.vote_count||0});
export function fullOf(j){
  const m=metaOf(j);m.full=1;m.at=Date.now();m.rt=j.runtime||0;m.g=(j.genres||[]).map(g=>g.name);m.ov=j.overview||'';
  const cr=j.credits||{};
  m.dir=(cr.crew||[]).filter(c=>c.job==='Director').map(c=>[c.id,c.name,c.profile_path||'']);
  m.cast=(cr.cast||[]).slice(0,10).map(c=>[c.id,c.name,c.character||'',c.profile_path||'']);
  const nl=((j['watch/providers']||{}).results||{})[tmdbRegion()]||{};
  const pv=a=>(a||[]).slice().sort((x,y)=>(x.display_priority||0)-(y.display_priority||0)).map(p=>[p.provider_id,p.provider_name,p.logo_path]);
  m.wp={link:nl.link||'',flat:pv(nl.flatrate),free:pv([...(nl.free||[]),...(nl.ads||[])]),rent:pv(nl.rent),buy:pv(nl.buy)};
  const v=((j.videos||{}).results||[]).filter(v=>v.site==='YouTube');
  const tr=v.find(v=>v.type==='Trailer'&&v.official)||v.find(v=>v.type==='Trailer')||v.find(v=>v.type==='Teaser');m.tr=tr?tr.key:'';
  const recs=((j.recommendations||{}).results||[]).slice(0,12).map(metaOf);m.rec=recs.map(r=>r.id);
  return {m,recs};
}
