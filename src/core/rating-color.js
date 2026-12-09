// Kleur per cijfer (10–100). Wordt later uit tokens.css gehaald.
/* kleur per cijfer: rood → oranje → geel → groen → blauw */
export const STOPS=[[1,[217,74,69]],[40,[236,104,85]],[50,[242,116,95]],[60,[245,158,74]],[65,[245,194,74]],[70,[217,214,79]],[75,[142,219,108]],[80,[79,214,168]],[85,[82,207,214]],[90,[92,200,245]],[95,[122,184,250]],[100,[154,168,255]]];
export function colorOf(t){
  if(!t)return'#8A9DB8';
  for(let i=1;i<STOPS.length;i++){const[a,ca]=STOPS[i-1],[b,cb]=STOPS[i];
    if(t<=b){const f=(t-a)/(b-a);return'rgb('+ca.map((c,j)=>Math.round(c+(cb[j]-c)*f)).join(',')+')'}}
  return'rgb(154,168,255)';
}
export const TRACK='linear-gradient(90deg,'+STOPS.map(([p,c])=>'rgb('+c.join(',')+') '+Math.max(0,(p-10)/90*100).toFixed(1)+'%').join(',')+')';
