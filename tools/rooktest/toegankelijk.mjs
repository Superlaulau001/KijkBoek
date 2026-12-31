// Is elk scherm te gebruiken met alleen een toetsenbord of met een schermlezer (VoiceOver)? docs/plan-website.md, stap 7. In een echte Chrome, met verzonnen
// films, ingelogd op een nagebootste server, uitgelogd, en als je rondkijkt zonder account; er gaat niets naar buiten. Nodig: een dev-server (npm run dev).
//   node tools/rooktest/toegankelijk.mjs http://localhost:5173/ [--maat=laptop,telefoon] [--alleen=start,film] [--taal=en] [--letters]
// Per scherm: heeft elke knop, elk veld en elk plaatje een naam? Is er een kop? Kun je met Tab overal komen waar je ook kunt klikken, en zie je dan waar je
// bent? Is tekst leesbaar op zijn achtergrond (contrast 4,5, of 3 bij grote letters)? --letters toont ook tekst op een plaatje: dat kan hij niet meten.
// Exit 1 als er iets mis is. Wat deze proef niet kan: horen of het ook prettig klinkt. Loop daarom vóór de lancering zelf een keer met VoiceOver door de app.
import { LAURA, MENSEN, sessieVan, sleep, startChrome } from './tabbladen-chrome.mjs';
import { SCHERMEN, klaarzetten, naarScherm, stil, zetMaat } from './breed-schermen.mjs';
import { nepLeden } from './nepleden.mjs';
import { naarStap } from './pasmaken.mjs';
import { idVan } from './nepfilms.mjs';

const args = process.argv.slice(2), url = args.find(a => !a.startsWith('--')), optie = (n, anders = '') => (args.find(a => a.startsWith(`--${n}=`)) || `--${n}=${anders}`).slice(n.length + 3);
if (!url) { console.log('Gebruik: node tools/rooktest/toegankelijk.mjs http://localhost:5173/'); process.exit(1) }
const maten = optie('maat', 'laptop,telefoon').split(','), alleen = optie('alleen').split(',').filter(Boolean), taal = optie('taal', 'nl'), metLetters = args.includes('--letters');
const kies = lijst => lijst.filter(([n]) => !alleen.length || alleen.includes(n.replace(/^-/, ''))), schermen = kies(SCHERMEN);
/** Wat je ziet als je niet bent ingelogd. */
const uitgelogd = kies([['welkom', `await w(1700)`], ['inloggen', `click('#poort [data-poort="inloggen"]');await w(300)`], ['registreren', `click('#poort [data-poort="registreren"]');await tot(()=>$('#p-naam'));await w(600)`],
  ['geboren', naarStap('geboren') + 'await w(600)'], ['gegevens', naarStap('gegevens', {}, 'geboren') + 'await w(600)'], ['code', naarStap('code', {}, 'gegevens') + 'await w(600)']]);
const naarPoort = ({ A }, [, code]) => A.ev(`await tot(()=>$('#poort .welkom,#p-form')&&!$('#intro'));${code};return 1`);
/** Wat je ziet als je rondkijkt zonder account (core/bezoek.js). Elk scherm begint in de app, met alles dicht. */
const BINNEN = `await tot(()=>!$('#intro'));const knop=$('#poort [data-act="rondkijken"]');if(!$('#poort').hidden){if(!knop)throw new Error('rondkijken staat uit');click('#poort [data-act="rondkijken"]')}
  const sh=await import('/src/core/sheets.js');(await import('/src/features/start/zegel.js')).sluitZegel();for(let i=0;i<5&&!$('#sheet').hidden;i++){sh.closeSheet();await w(400)}`;
const tab = id => `${BINNEN};__kb.navigate('tab',{id:'${id}'});await w(700)`, FILM = `${BINNEN};__kb.navigate('film',{id:${idVan(10)}});await tot(()=>$('#panel .fkb'));await w(800)`;
const rondkijken = kies([['bezoek-welkom', `await w(1700)`], ['bezoek-start', `${tab('zoek')};await tot(()=>$('#v-zoek [data-zegel]'))`], ['bezoek-zegel', `${tab('zoek')};await tot(()=>$('#v-zoek [data-zegel]'));click('[data-zegel]');await w(1100)`],
  ['bezoek-film', FILM], ['bezoek-menu', `${FILM};await openMenu();await w(600)`], ['bezoek-vraag', `${FILM};await openMenu();click('#panel [data-act="watch"]');await w(700)`], ['bezoek-inloggen', `${FILM};await openMenu();click('#panel [data-act="watch"]');await w(500);click('#panel [data-naar-poort="inloggen"]');await w(500)`],
  ['bezoek-vrienden', tab('sociaal')], ['bezoek-profiel', tab('profiel')], ['bezoek-instellingen', `${tab('profiel')};click('#v-profiel [data-act="settings"]');await w(800)`]]);
const naarBezoek = ({ A }, [, code]) => A.ev(`${code};return 1`);
/** Deze pagina's van Instellingen zijn er alleen als je een profiel op de server hebt en Vrienden echt aan staat, of (Meldingen) als het toestel meldingen kan geven: dat doet klaarzetten na als er een naam is. */
const ECHT = [{ naam: 'vrienden', aan: true }, { naam: 'vriendenDemo', aan: false }], ZONDER_DEMO = ['instel-zichtbaar', 'instel-code'], ALS_LID = [...ZONDER_DEMO, 'instel-meldingen'];
const lid = vlaggen => ({ account: LAURA, naam: 'Laura', vlaggen, leden: nepLeden({ profielen: { [LAURA.id]: { gebruikersnaam: 'laura', weergavenaam: 'Laura', bio: null, openbaar: true, code: 'kx4p7tqm', reviews_gevraagd: false, created_at: '2026-12-31T10:00:00Z' } }, geblokkeerd: [{ gebruikersnaam: 'mees', weergavenaam: 'Mees' }], mensen: MENSEN, sessieVan }) });

const NAAM_NODIG = new Set(['button', 'link', 'textbox', 'searchbox', 'checkbox', 'radio', 'switch', 'slider', 'combobox', 'listbox', 'option', 'tab', 'menuitem', 'spinbutton', 'image', 'img', 'dialog', 'heading', 'Iframe']);
/** Korte omschrijving van een element, om het terug te vinden. */
const WIE = `const wie=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+[...e.classList].slice(0,3).map(c=>'.'+c).join('')+(Object.keys(e.dataset).length?'['+Object.entries(e.dataset).slice(0,2).map(([k,v])=>k+'='+String(v).slice(0,14)).join(' ')+']':'')+' "'+(e.getAttribute('aria-label')||e.textContent||'').trim().replace(/\\s+/g,' ').slice(0,30)+'"';
const ziet=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})};`;

/** Hier is de vraag de kop, en die komt pas als je terug bent uit het andere venster. */
const ZONDER_KOP = new Set(['spel-elders']);
/** Namen: uit de boom die een schermlezer krijgt. */
async function namen({ A }, scherm) {
  const { nodes } = await A.doe('Accessibility.getFullAXTree'), mis = [], koppen = [];
  for (const n of nodes) {
    if (n.ignored) continue;
    const rol = n.role?.value, naam = (n.name?.value || '').trim();
    if (rol === 'heading') koppen.push([+(n.properties?.find(p => p.name === 'level')?.value?.value || 0), naam]);
    if (!NAAM_NODIG.has(rol) || naam) continue;
    let wie = ''; try { const { object } = await A.doe('DOM.resolveNode', { backendNodeId: n.backendDOMNodeId }); wie = (await A.doe('Runtime.callFunctionOn', { objectId: object.objectId, returnByValue: true, functionDeclaration: `function(){${WIE}const p=this.closest('section,#panel,#poort')||document.body;return wie(this)+' in '+(this.parentElement?wie(this.parentElement):'')}` })).result.value } catch (e) { wie = e.message }
    mis.push(`geen naam: ${rol} ${wie}`);
  }
  if (!koppen.length && !ZONDER_KOP.has(scherm)) mis.push('geen enkele kop');
  return mis;
}

/** Klikken kan, maar het toetsenbord komt er niet; en tekst die te weinig afsteekt. Niet: naast een venster, een losse zegel of de keuzes van de pen klikken (daar zijn het kruisje, 'Terug' en Escape voor), het
 *  kaartje van de winnaar (dat doet hetzelfde als de knop op zijn strook) en de twee blokjes in de naam (dat zijn letters die je niet hoort te zien). */
const KIJK = `${WIE}
const inert=e=>!!e.closest('[inert]'),mis=[],beeld=[];
for(const e of document.querySelectorAll('[data-act]:not(button):not(a[href]):not(input):not(select):not(textarea)'))if(!inert(e)&&ziet(e)&&e.tabIndex<0&&!e.matches('.scrim,.losrol,.penwaas,.qpboven'))mis.push('alleen met de muis: '+wie(e));
const kleur=s=>{const m=s.match(/[\\d.]+/g).map(Number);return s.startsWith('color(')?[m[0]*255,m[1]*255,m[2]*255,m[3]??1]:[m[0],m[1],m[2],m[3]??1]},over=(a,b)=>{const k=a[3];return [0,1,2].map(i=>a[i]*k+b[i]*(1-k)).concat(1)};
const licht=c=>{const [r,g,b]=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b},verschil=(a,b)=>{const [x,y]=[licht(a),licht(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05)};
const gezien=new Set(),loop=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
while(loop.nextNode()){
  const n=loop.currentNode,e=n.parentElement,tekst=n.textContent.trim();if(!tekst||!e||inert(e)||!ziet(e)||e.closest('script,style,[disabled],[aria-disabled=true]'))continue;
  const vak=document.createRange();vak.selectNodeContents(n);const r=vak.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;if(x<0||y<0||x>innerWidth||y>innerHeight||r.width<2)continue;
  const lagen=document.elementsFromPoint(x,y);if(!lagen.includes(e))continue;
  let dek=1;for(let p=e;p;p=p.parentElement)dek*=+getComputedStyle(p).opacity;
  let achter=null;const stapel=[];
  for(const l of lagen.slice(lagen.indexOf(e))){const s=getComputedStyle(l);if(l.tagName==='IMG'||l.tagName==='CANVAS'||l.tagName==='svg'||s.backgroundImage!=='none'){achter='beeld';break}const c=kleur(s.backgroundColor);if(c[3]>0){stapel.push(c);if(c[3]===1)break}}
  const s=getComputedStyle(e),px=parseFloat(s.fontSize),groot=px>=24||(px>=18.66&&+s.fontWeight>=700),eis=groot?3:4.5,sleutel=e.className+s.color+px;
  if(achter==='beeld'){if(!gezien.has('b'+sleutel)){gezien.add('b'+sleutel);beeld.push('op een beeld: '+wie(e)+' '+s.color)}continue}
  const grond=stapel.reverse().reduce((b,c)=>over(c,b),[10,14,24,1]),f=kleur(s.color);f[3]*=dek;if(!f[3])continue;const v=verschil(over(f,grond),grond);
  if(v<eis&&!gezien.has(sleutel)){gezien.add(sleutel);mis.push('slecht te lezen ('+v.toFixed(1)+', eis '+eis+'): '+wie(e)+' '+px+'px'+(e.closest('[aria-hidden=true]')?' (versiering)':''))}
}
return {mis,beeld}`;

/** Met Tab langs alles: kom je overal, en zie je waar je bent? In een datumveld kleurt de browser zelf de dag, de maand of het jaar. Bij het zoekveld en op het
 *  kaartje van de winnaar zit de rand niet op het veld zelf, maar op het vlak eromheen (omheen). */
const TE_BEREIKEN = `${WIE}const inert=e=>!!e.closest('[inert]');window.__tab=[...document.querySelectorAll('button,a[href],input,select,textarea,[tabindex]')].filter(e=>!inert(e)&&!e.disabled&&e.tabIndex>=0&&ziet(e));window.__tab[0]?.focus();return window.__tab.length`;
const STAP = `const e=document.activeElement;if(!e||e===document.body)return null;const s=getComputedStyle(e),v=e.type==='range'||e.type==='checkbox'||e.type==='radio'?getComputedStyle(e.nextElementSibling||e):s,r=e.getBoundingClientRect(),i=window.__tab.indexOf(e);
const ring=x=>(x.outlineStyle!=='none'&&parseFloat(x.outlineWidth)>0&&!/, 0\\)$/.test(x.outlineColor))||/0px 0px 0px 2px$/.test(x.boxShadow),vakje=e.closest('.cvak')&&[...e.closest('.cvak').querySelectorAll('i')].map(x=>getComputedStyle(x).borderTopColor),om=e.closest('.zveld,.qpregel'),omheen=om&&getComputedStyle(om.querySelector('.zvlak')||om).boxShadow!=='none';return {i,ring:ring(s)||ring(v)||omheen||(vakje&&new Set(vakje).size===2)||(e.matches('label input')&&ring(getComputedStyle(e.closest('label'))))||[...e.children].some(k=>[k,...k.children].some(x=>ring(getComputedStyle(x))))||e.matches('iframe,#panel,#scroller,[type=date]'),beeld:r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth}`;
async function toetsen({ A }, nog = 2) {
  const n = await A.ev(TE_BEREIKEN), mis = [], geweest = new Set([0]), zonder = new Set(), buiten = new Set();
  const tab = async () => { for (const type of ['rawKeyDown', 'keyUp']) await A.doe('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }) };
  for (let k = 0, leeg = 0; k < n * 2 + 12 && geweest.size < n && leeg < 4; k++) { await tab(); const nu = await A.ev(STAP); if (!nu) { leeg++; continue } if (nu.i >= 0) geweest.add(nu.i); if (!nu.ring && nu.i >= 0) zonder.add(nu.i); if (!nu.beeld && nu.i >= 0) buiten.add(nu.i) }
  const noem = set => A.ev(`${WIE}return ${JSON.stringify([...set].slice(0, 6))}.map(i=>window.__tab[i]&&wie(window.__tab[i]))`);
  // Tekende het scherm zich intussen opnieuw, dan zijn het andere knoppen geworden: opnieuw beginnen.
  const gemist = Array.from({ length: n }, (_, i) => i).filter(i => !geweest.has(i)), niet = await A.ev(`return ${JSON.stringify(gemist)}.filter(i=>window.__tab[i].isConnected)`);
  if (gemist.length && nog) return toetsen({ A }, nog - 1);
  if (niet.length) mis.push(`Tab komt er niet (${niet.length} van ${n}): ${(await noem(niet)).join(' | ')}`);
  if (zonder.size) mis.push(`niet te zien waar je bent (${zonder.size}): ${(await noem(zonder)).join(' | ')}`);
  if (buiten.size) mis.push(`buiten beeld (${buiten.size}): ${(await noem(buiten)).join(' | ')}`);
  return mis;
}

const { opstelling, sluit } = await startChrome(url, {}), t0 = Date.now(); let fout = 0;
const lijn = (s, regels) => console.log(`${regels.length ? 'MIS ' : 'goed'}  ${s}${regels.map(r => '\n        ' + r).join('')}`);
const GROEPEN = [[{ account: true }, schermen.filter(([n]) => !ALS_LID.includes(n)), naarScherm], [lid(ECHT), schermen.filter(([n]) => ZONDER_DEMO.includes(n)), naarScherm], [lid([]), schermen.filter(([n]) => n === 'instel-meldingen'), naarScherm], [{ uitgelogd: true }, uitgelogd, naarPoort], [{ bezoeker: true }, rondkijken, naarBezoek]];
await Promise.all(maten.flatMap(maat => GROEPEN.map(async ([wie, rij, naar]) => {
  if (!rij.length) return;
  const o = await opstelling({ ...wie, een: true, films: true }); await o.A.doe('Accessibility.enable'); await o.A.doe('DOM.enable');
  if (wie.account) await klaarzetten(o, maat, taal, wie.naam); else { await zetMaat(o, maat); await o.A.ev(`(await import('/src/core/settings.js')).setSetting?.('taal','${taal}')`); await o.A.herlaad() }
  for (const s of rij) {
    try {
      if (!await naar(o, s)) continue;
      await stil(o);   // halverwege een overgang is alles nog doorzichtig, en dus zogenaamd slecht te lezen
      const { mis, beeld } = await o.A.ev(KIJK), alles = [...await namen(o, s[0]), ...mis, ...(maat.startsWith('telefoon') ? [] : await toetsen(o)), ...(metLetters ? beeld : [])]; await sleep(50);
      fout += alles.length ? 1 : 0; lijn(`${maat} ${s[0]}`, [...new Set(alles)]);
    } catch (e) { fout++; lijn(`${maat} ${s[0]}`, ['liep vast: ' + e.message]) }
  }
  await o.weg();
})));
console.log(`\n${fout ? fout + ' scherm(en) met iets erop aan te merken.' : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
await sluit(); process.exit(fout ? 1 : 0);
