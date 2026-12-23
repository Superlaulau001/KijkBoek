// Opmaak- en rekenhulpjes zonder DOM of opslag (ook te testen met node --test).
// Datums en getallen volgen de app-taal (via core/i18n).
import { locale, lang } from './i18n/index.js';
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
/** Tekens binnen een woord die bijna niemand typt op een telefoon: apostrof, streepje en punt (Ocean's, X-Men, E.T., WALL·E). */
export const BINNENTEKEN=/['’‘`´.·-]/g;
/** De vormen waarin een naam of titel te vinden is: 'ocean s eleven' en 'oceans eleven'. */
export const zoekVormen=s=>[...new Set([norm(s),norm(String(s).replace(BINNENTEKEN,''))])];
export const pad=n=>String(n).padStart(2,'0');
export const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
export const today=()=>iso(new Date());
/** Een dag waarop je een film gezien kunt hebben: niet in de toekomst, en geen half getypt jaartal (0202). */
export const EERSTE_DAG='1900-01-01';
export const geldigeDag=s=>s>=EERSTE_DAG&&s<=today();
export const toDate=s=>{const [y,m,d]=String(s).split('-').map(Number);return new Date(y,(m||1)-1,d||1)};
// Een datum zonder tijd hoort bij geen enkele tijdzone: opmaken in UTC. Anders stond er na een vlucht overal de dag ervoor, omdat een
// DateTimeFormat de tijdzone houdt van het moment dat hij gemaakt werd.
const dtfCache={};
const dtf=(k,opt)=>dtfCache[locale()+k]??=new Intl.DateTimeFormat(locale(),{...opt,timeZone:'UTC'});
const utc=s=>{const [y,m,d]=String(s).split('-').map(Number);return Date.UTC(y,(m||1)-1,d||1)};
const zonderPunt=s=>s.replace('.','');   // 'mrt.' → 'mrt' (zoals de app het altijd liet zien)
/** Maandnamen in de app-taal: ['januari', …] of ['January', …]. */
export const maanden=()=>Array.from({length:12},(_,i)=>dtf('M',{month:'long'}).format(Date.UTC(2026,i,1)));
/** Korte maandnamen in de app-taal: ['jan', 'feb', 'mrt', …]. */
export const maandenKort=()=>Array.from({length:12},(_,i)=>zonderPunt(dtf('m',{month:'short'}).format(Date.UTC(2026,i,1))));
/** Datum voluit: '7 maart 2026' / 'March 7, 2026'. */
export const fmtDate=s=>s?dtf('d',{day:'numeric',month:'long',year:'numeric'}).format(utc(s)):'';
/** Korte datum zonder jaar: '7 mrt' / 'Mar 7'. */
export const fmtShort=s=>zonderPunt(dtf('s',{day:'numeric',month:'short'}).format(utc(s)));
/** Dag en maand voluit, zonder jaar: '25 december' / 'December 25'. */
export const fmtDag=s=>dtf('dm',{day:'numeric',month:'long'}).format(utc(s));
/** Weekdag voluit: 'woensdag' / 'Wednesday'. */
export const fmtWeekdag=s=>dtf('w',{weekday:'long'}).format(utc(s));
/** Kloktijd uit '20:30': '20.30' / '8:30 PM'. */
export const fmtTijd=s=>{const [u,m]=s.split(':').map(Number);return lang()==='nl'?`${pad(u)}.${pad(m)}`:dtf('u',{hour:'numeric',minute:'2-digit'}).format(Date.UTC(2026,0,1,u,m))};
// Cijfers worden intern bewaard van 10 tot 100 in stappen van 2, en getoond als sterren van 0,5 tot 5,0 (stappen van 0,1).
export const fmtR=t=>(Math.round(t/2)/10).toFixed(1).replace('.',lang()==='nl'?',':'.');
export const toStep=r=>r?Math.min(100,Math.max(10,Math.ceil(Math.round(r)/2)*2)):null;   // naar boven afronden op 0,1 ster
export const parseR=s=>{s=String(s).trim();let n=parseFloat(s.replace(',','.'));if(isNaN(n))return null;if(n<=5)n*=20;return toStep(n)};
/** Duur voluit: '1 uur en 44 minuten' / '1 hour and 44 minutes'. */
export function fmtDuur(m){
  if(!m)return'';const u=Math.floor(m/60),r=m%60,nl=lang()==='nl';
  const uur=u&&(nl?`${u} uur`:`${u} ${u===1?'hour':'hours'}`),min=r&&(nl?`${r} ${r===1?'minuut':'minuten'}`:`${r} ${r===1?'minute':'minutes'}`);
  return[uur,min].filter(Boolean).join(nl?' en ':' and ');
}
export const daysAgo=ms=>Math.floor((Date.now()-ms)/864e5);
/** Volgorde van datums en andere vaste tekst ('2026-12-01'): veel sneller dan localeCompare; dat is voor namen en titels. */
export const vgl=(a,b)=>a<b?-1:a>b?1:0;
export const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
export const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;
