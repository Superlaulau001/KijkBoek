// Foto's van de app in WebKit, dus zoals Safari hem tekent. Chrome en Safari verschillen soms: de gaatjes van een vel postzegels stonden in Safari een keer
// verkeerd terwijl Chrome ze goed zette. Met verzonnen films, net als breed.mjs; er gaat niets naar buiten. Nodig: een dev-server en Xcode (swiftc).
//   node tools/rooktest/webkit/foto.mjs http://localhost:5173/ --uit=<map> [--maat=laptop,tablet] [--alleen=start,film] [--taal=en] [--vlaggen=naam] [--uitgelogd]
import { createServer } from 'node:http';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { nepServer } from '../../../test/hulp/nepserver.js';
import { HULP, LAURA, MENSEN, antwoordVan, sessieVan } from '../tabbladen-chrome.mjs';
import { MATEN, MET_PROFIEL, MET_VRIENDEN, SCHERMEN, dicht } from '../breed-schermen.mjs';
import { nepBibliotheek, nepLijst } from '../nepfilms.mjs';
import { nepQuiz } from '../nepquiz.mjs';

const args = process.argv.slice(2), dev = args.find(a => !a.startsWith('--')), optie = (n, anders = '') => (args.find(a => a.startsWith(`--${n}=`)) || `--${n}=${anders}`).slice(n.length + 3);
if (!dev) { console.log('Gebruik: node tools/rooktest/webkit/foto.mjs http://localhost:5173/ --uit=<map>'); process.exit(1) }
const maten = optie('maat', 'laptop').split(','), alleen = optie('alleen').split(',').filter(Boolean), uit = resolve(optie('uit', 'Claude outputs/webkit')), uitgelogd = args.includes('--uitgelogd');
const vlaggen = [{ naam: 'ontdekBekend', aan: false }, ...optie('vlaggen').split(',').filter(Boolean).map(naam => ({ naam: naam.replace(/^!/, ''), aan: !naam.startsWith('!') }))];
mkdirSync(uit, { recursive: true });

// Een doorgeefluik voor de dev-server. In alle code staan Supabase en de posterserver op dit adres, zodat er niets naar buiten kan.
const maakWereld = () => ({ servers: Object.fromEntries(MENSEN.map(a => [a.id, nepServer({ user_id: a.id, start: Date.now() - 3600e3 })])), verstuurd: [], gevraagd: [], vlaggen, films: true });
async function luik() {
  const wereld = maakWereld(); let hier = '';
  const s = createServer(async (vraag, antwoord) => {
    try {
      const delen = []; for await (const d of vraag) delen.push(d); const postData = Buffer.concat(delen).toString();
      const nep = /^\/nep\/(supabase|beeld)(\/.*)/.exec(vraag.url);
      if (nep) {
        const [status, data] = await antwoordVan(wereld, { url: (nep[1] === 'beeld' ? 'https://image.tmdb.org' : 'https://nep.supabase.co') + nep[2], method: vraag.method, headers: vraag.headers, postData });
        antwoord.writeHead(status, { 'Content-Type': data.type || 'application/json' }); return antwoord.end(data.type ? data.body : JSON.stringify(data));
      }
      const lijst = nepLijst(vraag.url) || nepQuiz(vraag.url); if (lijst) { antwoord.writeHead(200, { 'Content-Type': 'text/javascript' }); return antwoord.end(lijst) }
      const r = await fetch(new URL(vraag.url, dev), { headers: { accept: vraag.headers.accept || '*/*' } }), soort = r.headers.get('content-type') || '', body = Buffer.from(await r.arrayBuffer());
      antwoord.writeHead(r.status, { 'Content-Type': soort });
      antwoord.end(/javascript|html/.test(soort) ? body.toString().replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '').replaceAll('https://image.tmdb.org', hier + 'nep/beeld').replace(/https:\/\/ksqfctahbxokhbykkuwu\.supabase\.co/g, hier + 'nep/supabase') : body);
    } catch (e) { antwoord.writeHead(500); antwoord.end(String(e)) }
  });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); hier = `http://localhost:${s.address().port}/`; return { hier, stop: () => { s.closeAllConnections(); s.close() } };
}

const map = mkdtempSync((process.env.S || tmpdir()) + '/webkit-foto-'), pre = `${HULP};const {w,$,click,tot,film,open,sheet,scherm,ster,toestel}=window.__r;`; let mis = 0;
const STIL = `for(let i=0,g=0;i<60&&g<3;i++){await w(50);const druk=document.getAnimations().some(a=>a.playState==='running'&&a.effect?.getComputedTiming().endTime!==Infinity),leeg=[...document.images].some(p=>{const r=p.getBoundingClientRect();return r.width&&r.bottom>0&&r.top<innerHeight&&!p.complete});g=druk||leeg?0:g+1}`;
// supabase-js noemt het vakje met de sessie naar het adres van de server, en dat is hier het doorgeefluik op localhost
const zet = `localStorage.setItem('kb-instellingen',JSON.stringify({taal:'${optie('taal', 'nl')}'}));if(!localStorage.getItem('kb-vlaggen'))localStorage.setItem('kb-vlaggen',${JSON.stringify(JSON.stringify({ at: 0, rijen: vlaggen }))});`
  + (uitgelogd ? '' : `if(!localStorage.getItem('nep-klaar')){localStorage.setItem('kb-account',${JSON.stringify(JSON.stringify(LAURA))});localStorage.setItem('sb-localhost-auth-token',${JSON.stringify(JSON.stringify(sessieVan(LAURA)))});localStorage.setItem('nep-klaar','1')}`);
try {
  execFileSync('swiftc', ['-O', new URL('foto.swift', import.meta.url).pathname, '-o', map + '/foto'], { stdio: ['ignore', 'ignore', 'pipe'] });
  writeFileSync(map + '/init.js', `try{${zet}}catch(e){}`);
  await Promise.all(maten.map(async maat => {
    const [breed, hoog] = MATEN[maat], poort = await luik(), dag = new Date().toLocaleDateString('sv-SE');
    const stappen = uitgelogd ? [[`${pre}await w(900);${STIL};return 1`, `${uit}/${maat}-uitgelogd.png`]]
      : [[`${pre}const r=await (await import('/src/features/dev/logic.js')).importBackup(${JSON.stringify(JSON.stringify(nepBibliotheek(dag)))});if(!r.ok)throw new Error(r.reden);return 1`], ['herlaad'],
        ...SCHERMEN.filter(([n]) => (alleen.length ? alleen.includes(n.replace(/^-/, '')) : ![...MET_PROFIEL, ...MET_VRIENDEN].includes(n))).map(([naam, code]) => [`${pre}${naam === 'filters' || naam.startsWith('-') ? '' : dicht};${code};${STIL};return 1`, ...(naam.startsWith('-') ? [] : [`${uit}/${maat}-${naam}.png`])])];
    writeFileSync(`${map}/${maat}.json`, JSON.stringify(stappen));
    const p = spawn(map + '/foto', [poort.hier, map + '/init.js', `${map}/${maat}.json`, String(breed), String(hoog)]); let tekst = ''; p.stdout.on('data', d => { tekst += d });
    const code = await new Promise(r => p.on('exit', r)); poort.stop(); if (tekst || code) { mis++; console.log(`${maat}: ${tekst.trim() || 'stopte met ' + code}`) }
  }));
} finally { rmSync(map, { recursive: true, force: true }) }
console.log(`foto's in ${uit}`); process.exit(mis ? 1 : 0);
