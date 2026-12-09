// Opmaak- en rekenhulpjes zonder DOM of opslag (ook te testen met node --test).
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const pad=n=>String(n).padStart(2,'0');
export const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
export const today=()=>iso(new Date());
export const toDate=s=>{const [y,m,d]=String(s).split('-').map(Number);return new Date(y,(m||1)-1,d||1)};
export const MAAND=['januari','februari','maart','april','mei','juni','juli','augustus','september','oktober','november','december'];
export const MKORT=['jan','feb','mrt','apr','mei','jun','jul','aug','sep','okt','nov','dec'];
export const DAG=['zo','ma','di','wo','do','vr','za'];
export const fmtDate=s=>{if(!s)return'';const d=toDate(s);return d.getDate()+' '+MAAND[d.getMonth()]+' '+d.getFullYear()};
/** Korte datum zonder jaar: '7 jan'. */
export const fmtShort=s=>{const d=toDate(s);return d.getDate()+' '+MKORT[d.getMonth()]};
// Cijfers worden intern bewaard van 10 tot 100 in stappen van 2, en getoond als sterren van 0,5 tot 5,0 (stappen van 0,1).
export const fmtR=t=>(Math.round(t/2)/10).toFixed(1).replace('.',',');
export const toStep=r=>r?Math.min(100,Math.max(10,Math.ceil(Math.round(r)/2)*2)):null;   // naar boven afronden op 0,1 ster
export const parseR=s=>{s=String(s).trim();let n=parseFloat(s.replace(',','.'));if(isNaN(n))return null;if(n<=5)n*=20;return toStep(n)};
export const fmtRun=m=>m?(m>=60?Math.floor(m/60)+' u '+(m%60?m%60+' min':''):m+' min').trim():'';
export const daysAgo=ms=>Math.floor((Date.now()-ms)/864e5);
export const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
export const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;
