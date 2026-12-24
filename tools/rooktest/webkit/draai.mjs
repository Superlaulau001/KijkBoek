// Gedeeld door de WebKit-proeven (twee.mjs en adressen.mjs): stappen verzamelen, en ze uitvoeren in twee tabbladen van WebKit (twee.swift).
// Zonder account en zonder netwerk naar buiten. Heeft Xcode nodig (swiftc).
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { HULP } from '../tabbladen-chrome.mjs';

const NAV = /^(laad|herlaad|terug|vooruit|wacht)( |$)/, pre = 'const {w,$,click,tot,film,open,sheet,openMenu,inMenu,scherm,ster,toestel}=window.__r,{store}=window.__kb||{};';
const init = `try{if(!localStorage.getItem('kb-vlaggen'))localStorage.setItem('kb-vlaggen',JSON.stringify({at:0,rijen:[{naam:'accounts',aan:false},{naam:'ontdekBekend',aan:false}]}))}catch(e){}
window.__fout=[];addEventListener('error',e=>__fout.push(e.message));addEventListener('unhandledrejection',e=>__fout.push('belofte: '+e.reason));for(const k of ['warn','error']){const was=console[k];console[k]=(...x)=>{__fout.push(k+': '+x.join(' '));was(...x)}}
/* niets naar buiten: anders hangt de uitkomst af van wat TMDB vandaag antwoordt */
{const haal=window.fetch;window.fetch=(v,...r)=>new URL(v?.url||v,location.href).protocol==='https:'?Promise.reject(new TypeError('Load failed')):haal(v,...r)}\n${HULP}`;

/** Een nieuwe proef: {s, draai}. map: serveer die map op capacitor://localhost, zoals de iOS-app (app.mjs). extra: javascript dat vóór de app draait. */
export function maakProef(url, { map: appMap = '', extra = '' } = {}) {
  const stappen = [], moet = new Map();
  return {
    /** Een stap in tabblad A of B. code: javascript, of 'laad [pad]', 'herlaad', 'terug', 'vooruit', 'wacht' (de app laadt zichzelf opnieuw). uitkomst: wat eruit moet komen (weglaten = maakt niet uit). */
    s(wie, naam, code, uitkomst) { stappen.push([wie, naam, NAV.test(code) ? code : pre + code]); if (uitkomst !== undefined) moet.set(naam, uitkomst) },
    /** Alles uitvoeren en laten zien; stopt met exit 1 als er iets mis is. */
    draai() {
      const map = mkdtempSync((process.env.S || tmpdir()) + '/webkit-proef-'); let mis = 0;
      writeFileSync(map + '/init.js', init + extra); writeFileSync(map + '/stappen.json', JSON.stringify(stappen));
      try {
        execFileSync('swiftc', ['-O', new URL('twee.swift', import.meta.url).pathname, '-o', map + '/twee'], { stdio: ['ignore', 'ignore', 'pipe'] });
        const r = spawnSync(map + '/twee', [url, map + '/init.js', map + '/stappen.json', appMap], { encoding: 'utf8' }), uit = {};
        for (const regel of r.stdout.split('\n').filter(Boolean)) { const o = JSON.parse(regel); if (typeof o[''] === 'string') { mis++; console.log('MIS     een tussenstap: ' + o['']) } Object.assign(uit, o) }
        if (uit.fout) { mis++; console.log('MIS     ' + uit.fout) }
        if (r.status) { mis++; console.log('MIS     de proef stopte te vroeg: ' + (r.stderr.trim().split('\n')[0] || r.signal || r.status)) }
        for (const [naam, v] of moet) { const goed = JSON.stringify(uit[naam]) === JSON.stringify(v); if (!goed) mis++; console.log(goed ? 'goed    ' + naam : `MIS     ${naam}: ${JSON.stringify(uit[naam])}, verwacht ${JSON.stringify(v)}`) }
      } finally { rmSync(map, { recursive: true, force: true }) }
      console.log(mis ? `\n${mis} mis` : '\nalles goed'); process.exit(mis ? 1 : 0);
    }
  };
}
