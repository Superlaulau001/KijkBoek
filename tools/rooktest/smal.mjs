// Een kleine telefoon, lange woorden, grote letters en een echte vinger, in een echte Chrome: past alles, en opent je vinger wat hij aanraakt?
// Hoe het eruitziet staat op de foto's van breed.mjs; hier gaat het om wat er misgaat zonder dat je het op een gewone foto ziet.
// node tools/rooktest/smal.mjs <url van een dev-server> [--alleen=<deel van de naam>] [--samen=<hoeveel proeven tegelijk>]
// Nagebootste Supabase en TMDB met verzonnen films: er gaat niets naar buiten. Duurt ongeveer een halve minuut. Exit 1 als een proef mislukt.
import { startChrome, sleep, MENSEN, NAAR_INLOGGEN, SAM, sessieVan } from './tabbladen-chrome.mjs';
import { SCHERMEN, klaarzetten, naarScherm } from './breed-schermen.mjs';
import { nepLeden } from './nepleden.mjs';
import { naarStap, TYPEN } from './pasmaken.mjs';
import { gelijk } from './plek.mjs';

const args = process.argv.slice(2), [url] = args.filter(a => !a.startsWith('--')), optie = (n, anders) => (args.find(a => a.startsWith(`--${n}=`)) || '').split('=')[1] || anders;
if (!url) { console.log('Gebruik: node tools/rooktest/smal.mjs http://localhost:5173/'); process.exit(1) }
const { opstelling, sluit } = await startChrome(url);
setTimeout(() => { console.log('\nTOTALE TIMEOUT (150 s), gestopt.'); sluit().then(() => process.exit(1)) }, 150e3).unref();

/** Een iPhone 17, een iPhone SE, en de kleinste die er is (ook een gewone iPhone met 'Grotere weergave'). */
const TELEFOONS = [[390, 844], [375, 667], [320, 568]];
/** Zo groot is het scherm, en zo groot zijn de letters (in procenten). */
async function maat(t, [width, height], letters = 100) {
  await t.doe('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true, screenWidth: width, screenHeight: height });
  await t.doe('Emulation.setTouchEmulationEnabled', { enabled: true }); await t.ev(`document.documentElement.style.fontSize='${letters}%';await w(150)`);
}
const naar = (t, naam) => naarScherm({ A: t }, SCHERMEN.find(s => s[0] === naam));
/** Wacht tot er niets meer beweegt: een venster schuift van opzij binnen, en zolang klopt geen enkele plek. De stoelen in een zaal bewegen met het rollen mee, en die staan dus stil. */
const STIL = `await tot(()=>!document.getAnimations().some(a=>a.timeline===document.timeline&&a.playState==='running'&&a.effect?.getComputedTiming().endTime!==Infinity));`;

const proeven = [], proef = (naam, fn, opties = {}) => proeven.push({ naam, fn, opties });

// ---- lange woorden ----
/** Zet deze tekst overal waar sel op past, en kijk hoeveel punten hij buiten zijn vak of buiten het scherm valt (een vak dat afknipt telt mee). */
const buiten = (t, sel, tekst) => t.ev(`const l=await tot(()=>{const l=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e=>e.checkVisibility());return l.length&&l});l.forEach(e=>{e.textContent=${JSON.stringify(tekst)}});await w(60);${STIL}
  const grens=e=>{let g=innerWidth;for(;e;e=e.parentElement)if(getComputedStyle(e).overflowX!=='visible')g=Math.min(g,e.getBoundingClientRect().right);return g};
  const rechts=e=>{const r=document.createRange();r.selectNodeContents(e);return Math.max(...[...r.getClientRects()].map(q=>q.right))};return Math.max(0,...l.map(e=>Math.round(rechts(e)-grens(e))))`);
const WOORD = 'Onderwaterfotografenvereniging', LINK = 'https://www.voorbeeld.example/2026/11/recensie-van-een-heel-lange-titel-zonder-spaties';

proef('Een lang woord in een titel, een naam of een review breekt af', async ({ A }) => {
  for (const m of TELEFOONS) {
    await maat(A, m);
    const past = async (wat, sel, tekst) => gelijk(`${wat} op ${m[0]} breed, punten buiten zijn vak`, await buiten(A, sel, tekst), 0);
    await naar(A, 'zoeken-typen'); await past('titel in de zoekresultaten', '#v-browse .zrij .t b', WOORD); await naar(A, '-zoekveld-leeg');
    await naar(A, 'profiel-dagboek'); await past('titel in het Dagboek', '#v-profiel .dt b', WOORD);
    await naar(A, 'profiel-lijsten'); await past('naam van een lijst', '#v-profiel .lpkop b', WOORD);
    await naar(A, 'film'); await past('naam van een maker naast het affiche', '#ftekst .flink', WOORD); await past('de regels naast het affiche', '#ftekst p', 'Originele titel: ' + WOORD);
    await A.ev(`click('#panel [data-act="reviews"]')`); await past('link in een review', '#panel .rev .rt', LINK);
  }
});

proef('Een lang e-mailadres past in Instellingen en in de inlogpoort, en staat als het kan in één stuk', async ({ A }) => {
  const adres = 'voornaam.achternaam@bedrijfsnaam.nl';
  for (const m of TELEFOONS) {
    await maat(A, m); await naar(A, 'instel-account'); const RIJ = '#panel .ivol div.irij :is(small, .irwaarde)';
    // zo'n account heeft Laura nu: de regel kiest zelf of het adres ernaast past of eronder komt
    const zet = email => A.ev(`const a=JSON.parse(localStorage.getItem('kb-account'));a.email=${JSON.stringify(email)};localStorage.setItem('kb-account',JSON.stringify(a));(await import('/src/core/sheets.js')).keepTop();await w(80);return document.querySelector('${RIJ}').textContent`);
    for (const email of ['een.' + 'heel.'.repeat(12) + 'lang.' + adres, adres, 'kort@adres.nl']) { gelijk('het adres staat er', await zet(email), email); gelijk(`${email.slice(0, 40)} op ${m[0]} breed`, await buiten(A, '#panel .ivol div.irij :is(small, .irwaarde)', email), 0) }
    await zet(adres); if (m[0] > 320) gelijk('regels voor de naam, en voor het adres eronder', await A.ev(`const n=e=>{const r=document.createRange();r.selectNodeContents(e);return r.getClientRects().length},b=document.querySelector('#panel .ivol div.irij small');return [n(b.parentElement.firstChild),n(b)]`), [1, 1]);
  }
});

proef('Het codescherm van de inlogpoort past, ook met een lang e-mailadres', async ({ A }) => {
  await A.ev(NAAR_INLOGGEN);
  for (const m of TELEFOONS) {
    await maat(A, m); await A.ev(`Object.assign((await import('/src/features/account/logic.js')).P,{scherm:'code',email:'x@y.nl'});(await import('/src/features/account/screen.js')).tekenPoort()`);
    gelijk(`adres in de uitleg op ${m[0]} breed`, await buiten(A, '#poort .poort-uitleg b', 'wilhelmina.vandenheuvel@studentenmail.example.org'), 0);
  }
}, { account: false, uitgelogd: true });

// ---- een echte vinger ----
/** Voor elke knop die past bij sel: hoe hoog is het vlak dat reageert (langs het midden), en opent elk punt van de knop zelf ook die knop? → [[tekst, hoogte, mis]] */
const raak = (t, sel) => t.ev(`${STIL}const uit=[];for(const e of document.querySelectorAll(${JSON.stringify(sel)})){if(!e.checkVisibility())continue;e.scrollIntoView({block:'center'});await w(30);
  const q=e.getBoundingClientRect(),is=(x,y)=>{const o=document.elementFromPoint(x,y);return !!o&&(o===e||e.contains(o))},x=q.left+Math.min(q.width/2,40),y=q.top+q.height/2;let hoog=1,mis=0;for(let i=1;i<60&&is(x,y-i);i++)hoog++;for(let i=1;i<60&&is(x,y+i);i++)hoog++;
  for(let a=q.left+1;a<q.right-1;a+=4)for(let b=q.top+1;b<q.bottom-1;b+=2)if(!is(a,b))mis++;uit.push([e.textContent.trim().slice(0,30),hoog,mis])}return uit`);
/** Wat er in dit vak buiten beeld valt, of dat het opzij schuift. */
const past = rol => `const r=$('${rol}'),mis=[];if(r.scrollWidth>r.clientWidth+1)mis.push('schuift opzij');for(const e of r.closest('#poort,#panel').querySelectorAll(':is(h1,p,label,button,.ivak,.cvak,.pas,.pasnaam,.pasgnaam):not([hidden])')){const q=e.getBoundingClientRect();if(e.checkVisibility()&&(q.left<-.5||q.right>innerWidth+.5))mis.push('buiten beeld: '+(e.id||e.className||e.textContent))}return mis`;
/** Minstens `hoog` punten om op te tikken, en geen punt van de knop opent iets anders. De eigen regel is 44 (docs/stijl.md); 43 = een half punt afronding.
 *  Tekent het scherm zich net opnieuw (er komen filmgegevens binnen), dan is de gemeten knop al vervangen: dan nog eens. Een echte fout blijft staan. */
async function goedTeRaken(t, wat, sel, hoog = 43) {
  let l, mis; for (let i = 0; i < 4 && !(l?.length && !mis.length); i++) { if (i) await sleep(250); l = await raak(t, sel); mis = l.filter(([, h, m]) => h < hoog || m) }
  if (!l.length) throw new Error(`${wat}: niet gevonden (${sel})`);
  if (mis.length) throw new Error(`${wat}: [tekst, hoogte, punten die iets anders openen] ${JSON.stringify(mis)}, verwacht minstens ${hoog} hoog en 0 mis`);
}
/** Een knop met ronde hoeken: alleen de hoogte, want de hoekjes horen er niet bij. */
async function hoogGenoeg(t, wat, sel, hoog = 43) {
  const l = await raak(t, sel), mis = l.filter(([, h]) => h < hoog); if (!l.length || mis.length) throw new Error(`${wat}: ${l.length ? JSON.stringify(mis) : 'niet gevonden'}, verwacht minstens ${hoog} hoog`);
}
/** Vegen met één vinger, in stapjes. */
async function veeg(t, [x, y], [dx, dy]) {
  const punt = (type, a, b) => t.doe('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: a, y: b }] });
  await punt('touchStart', x, y); for (let i = 1; i <= 6; i++) { await sleep(16); await punt('touchMove', x + dx * i / 6, y + dy * i / 6) } await punt('touchEnd'); await sleep(120);
}

proef('Namen en knoppen op het filmscherm: je opent wat je aanraakt', async ({ A }) => {
  for (const m of TELEFOONS) {
    await maat(A, m); await naar(A, 'film'); await goedTeRaken(A, `de maker naast het affiche op ${m[0]} breed`, '#ftekst .flink'); await A.ev(`$('#ftekst .flink').insertAdjacentHTML('afterend',' en <button class="flink" data-person="1">Daniel Schouten</button>')`);
    await goedTeRaken(A, `twee makers naast het affiche op ${m[0]} breed`, '#ftekst .flink', 23); await goedTeRaken(A, `namen bij 'Over de film' op ${m[0]} breed`, '.fmet .flink', 23); await goedTeRaken(A, `de datum van een eerdere kijkbeurt op ${m[0]} breed`, '#panel button.fdag');
    await goedTeRaken(A, `alle makers op ${m[0]} breed`, '[aria-controls="fmensen"]'); await A.ev(`click('[aria-controls="fmensen"]');click('[aria-controls="fwaar"]')`);
    await goedTeRaken(A, `de lijst met makers op ${m[0]} breed`, '#fmensen .person'); await goedTeRaken(A, `alle opties op ${m[0]} breed`, '#fwaar .linkbtn');
    await A.ev(`$('#ov').insertAdjacentHTML('afterend','<button class="linkbtn" id="meer">Meer lezen</button>')`); await goedTeRaken(A, `meer lezen op ${m[0]} breed`, '#meer', 33); await goedTeRaken(A, `namen onder 'Meer lezen' op ${m[0]} breed`, '.fmet .flink', 23);
    await A.ev(`click('#panel [data-act="reviews"]')`); await A.ev(`(await tot(()=>$('#panel .rev'))).insertAdjacentHTML('beforeend','<button class="linkbtn">Lees verder</button><a class="linkbtn rl">Op TMDB</a><button class="linkbtn md-knop">Verbergen</button><button class="linkbtn md-knop">Melden</button>')`); await goedTeRaken(A, `onder een review op ${m[0]} breed`, '#panel .rev .linkbtn', 30);   // op twee regels staan ze 30 uit elkaar
  }
});

proef('De knoppen bovenaan je profiel zijn goed te raken', async ({ A }) => {
  for (const m of TELEFOONS) {
    await maat(A, m); await naar(A, 'profiel'); await goedTeRaken(A, `Instellingen, je naam en de drie puntjes op ${m[0]} breed`, '.pnaam button'); await goedTeRaken(A, `de onderdelen op ${m[0]} breed`, '.ptabs button', 40);
    const [[, hoog]] = await raak(A, '.mijfoto'); if (hoog < 75) throw new Error(`je foto op ${m[0]} breed: ${hoog} hoog`);   // rond, dus de hoeken horen er niet bij
    await goedTeRaken(A, `je zin op ${m[0]} breed`, '.mijzin', 40);
    await naar(A, 'profiel-aanpassen'); await goedTeRaken(A, `Profiel aanpassen op ${m[0]} breed`, '#panel .mijtop > div button'); await goedTeRaken(A, `een andere filmfoto op ${m[0]} breed`, '#panel .mijrij .kv');
  }
});

proef('Kleine knoppen in Instellingen, op de Kijklijst en in een venster zijn goed te raken', async ({ A }) => {
  for (const m of [TELEFOONS[0], TELEFOONS[2]]) {
    await maat(A, m); await naar(A, 'instellingen'); await goedTeRaken(A, `een rij op ${m[0]} breed`, '#panel button.irij'); await naar(A, 'instel-taal'); await goedTeRaken(A, `taal op ${m[0]} breed`, '#panel [data-taal]'); await naar(A, 'instel-over'); await goedTeRaken(A, `privacybeleid op ${m[0]} breed`, '#panel [data-act="poortPrivacy"]');
    await naar(A, 'profiel-kijk'); await A.ev(`click('#panel [data-act="kijkMenu"]');await tot(()=>$('#panel .lmenu'))`); await goedTeRaken(A, `het menu op ${m[0]} breed`, '#panel .fmvak'); await goedTeRaken(A, `Volgorde op ${m[0]} breed`, '#panel .fmrij');
    await A.ev(`click('#panel [data-act="lijstVolg"]');await tot(()=>$('#panel .lvolg'))`); await hoogGenoeg(A, `de keuzes bij Volgorde op ${m[0]} breed`, '#panel .lvolg button');
    await A.ev(`click('#panel [data-act="lijstKies"]');await tot(()=>$('#panel .lpillen'));await w(300)`); await hoogGenoeg(A, `Een andere en Toon alles op ${m[0]} breed`, '#panel .lpillen button');
    await naar(A, 'film-lijst'); await goedTeRaken(A, `de plus op ${m[0]} breed`, '#panel .lkplus'); await goedTeRaken(A, `een lijst op ${m[0]} breed`, '#panel .lkrij');
    await A.ev(`(await import('/src/core/sheets.js')).show({k:'add'});await tot(()=>$('#panel #nt'));await w(500)`); await goedTeRaken(A, `Terug op ${m[0]} breed`, '#panel .back');
  }
});

proef('De knoppen van de inlogpoort zijn goed te raken', async ({ A }) => {
  await A.ev(NAAR_INLOGGEN);
  for (const m of [TELEFOONS[0], TELEFOONS[2]]) {
    await maat(A, m);
    for (const s of ['inloggen', 'registreren', 'code', 'vergeten', 'nieuw']) {
      await A.ev(`Object.assign((await import('/src/features/account/logic.js')).P,{scherm:'${s}',email:'x@y.nl'});(await import('/src/features/account/screen.js')).tekenPoort()`);
      if (s !== 'registreren') await goedTeRaken(A, `${s} op ${m[0]} breed`, '#poort .linkbtn');   // die heeft je filmpas: hieronder
    }
  }
}, { account: false, uitgelogd: true });

proef('Een account maken met je filmpas: alles past, ook met grote letters, en is goed te raken', async ({ A }) => {
  await A.ev(NAAR_INLOGGEN + `click('#poort [data-poort="registreren"]')`); const lang = { naam: 'Wilhelmina van den Heuvel', email: 'wilhelmina.vandenheuvel@studentenmail.example' }, stappen = ['registreren', 'geboren', 'gegevens', 'code'];
  for (const [i, s] of stappen.entries()) {
    if (i) await A.ev(naarStap(s, lang, stappen[i - 1]));
    for (const [m, letters] of [[TELEFOONS[0], 100], [TELEFOONS[2], 100], [TELEFOONS[2], 130]]) {
      await maat(A, m, letters); const waar = `${s} op ${m[0]} breed, letters ${letters}%`;
      gelijk(waar, await A.ev(past('.pmrol')), []);
      await goedTeRaken(A, waar, '#poort :is(.pmterug, .pmwissel .pmlink, .ivlinks button)'); await hoogGenoeg(A, waar, '#poort :is(#p-knop, .pil button, [data-paskleur], [data-act="pasOog"])'); if (s === 'gegevens' || s === 'code') await goedTeRaken(A, `in de kleine zin, ${waar}`, '#poort .pmklein .pmlink', 36);
    }
    await maat(A, TELEFOONS[0]);
  }
}, { account: false, uitgelogd: true });

const lang = { naam: 'Wilhelmina van den Heuvel', gebruikersnaam: 'wilhelminavandenheuv' }, VENSTERS = [[TELEFOONS[0], 100], [TELEFOONS[2], 100], [TELEFOONS[2], 130]];
/** Op drie maten: valt er niets buiten beeld, en zijn de knoppen goed te raken? Met gewone letters staat je naam er ook helemaal. */
async function opElkeMaat(t, wat, knoppen) {
  for (const [m, letters] of VENSTERS) {
    await maat(t, m, letters); await t.ev(`await w(120);${STIL}`); const waar = `${wat} op ${m[0]} breed, letters ${letters}%`; gelijk(waar, await t.ev(past('#panel')), []); await hoogGenoeg(t, waar, knoppen);
    if (letters === 100) gelijk(waar + ', de naam op de pas is afgekapt', await t.ev(`const n=$('#panel .pasnaam');return !!n&&(n.scrollHeight>n.clientHeight+1||n.scrollWidth>n.clientWidth+1)`), false);
  }
  await maat(t, TELEFOONS[0]);
}
proef('Je filmpas is klaar, een film kiezen, en de pas in Instellingen: alles past, ook met grote letters', async ({ A }) => {
  await A.ev(NAAR_INLOGGEN + `click('#poort [data-poort="registreren"]')`); await A.ev(naarStap('binnen', lang) + `await tot(()=>$('#panel .fpklaar'))`); await opElkeMaat(A, 'klaar', '#panel :is(.pasfilm, .irij, .doe)');
  await A.ev(`click('#panel [data-act="pasKies"]');await tot(()=>$('#fp-zoek'));await w(400)`); await A.ev(TYPEN + `typ('#fp-zoek','de');await tot(()=>$('#fp-films [data-pas-nieuw]'),6000)`); await opElkeMaat(A, 'kiezen', '#panel :is([data-act="back"], [data-pas-nieuw])');
  await A.ev(`const S=await import('/src/core/sheets.js');S.back();await w(450);S.back();await w(450);S.show({k:'settings'});await tot(()=>$('#panel .inaam'));await w(450)`); await opElkeMaat(A, 'je naam bovenaan', '#panel :is(.inaam, .inpen)'); await goedTeRaken(A, 'de naam en de pen', '#panel .inpen');
  await A.ev(`click('#panel .inaam');await tot(()=>$('#panel .pas.vol'));await w(450)`); await opElkeMaat(A, 'je pas in Instellingen', '#panel :is(.pasfilm, [data-paskleur], .irij)');
}, { account: false, uitgelogd: true, leden: nepLeden({ sessieVan, nieuwMens: email => ({ id: SAM.id, email }) }) });
proef('Een pas maken met een account dat er al is: alles past, ook met grote letters', async ({ A }) => {
  await A.ev(`(await import('/src/core/sheets.js')).show({k:'settings'});await tot(()=>$('#panel .inaam'));await w(450);click('#panel .inaam');await tot(()=>$('#fp'));await w(450)`); await opElkeMaat(A, 'leeg', '#panel :is([data-paskleur], .pil button, .doe)');
  await A.ev(TYPEN + `typ('#fp-naam','${lang.naam}');typ('#fp-gebruikersnaam','${lang.gebruikersnaam}');await w(700)`); await opElkeMaat(A, 'ingevuld', '#panel :is([data-paskleur], .pil button, .doe)');
}, { leden: nepLeden({ mensen: MENSEN, sessieVan }) });

proef('Zoeken: rol je door de resultaten, dan zakt het toetsenbord en blijft je zoekwoord staan', async ({ A }) => {
  const stand = `return [document.activeElement.id,$('#q').value]`; await maat(A, TELEFOONS[0]); await naar(A, 'zoeken'); await A.ev(`$('.ztijd').scrollIntoView({block:'center'});$('#q').focus({preventScroll:true});await w(100)`);
  const midden = sel => A.ev(`const r=$('${sel}').getBoundingClientRect();return [Math.min(r.left+200,innerWidth-40),r.top+r.height/2]`);
  await veeg(A, await midden('.ztijd'), [-120, 4]); gelijk('een rij opzij: het toetsenbord blijft', await A.ev(stand), ['q', '']); gelijk('en de rij rolt', await A.ev(`return $('.ztijd').scrollLeft>40`), true);
  await naar(A, 'zoeken-typen'); await A.ev(`$('#q').focus()`); await veeg(A, await midden('.search'), [0, 60]); gelijk('vegen in het zoekveld zelf', await A.ev(stand), ['q', 'e']);
  await veeg(A, await midden('#res [data-open]'), [0, 5]); await A.ev(`await tot(()=>$('#panel #ftekst'))`); await naar(A, 'zoeken-typen'); await A.ev(`$('#q').focus()`);   // een tik die een beetje schuift opent gewoon de film
  await veeg(A, [200, 420], [6, -150]); gelijk('door de resultaten', await A.ev(stand), ['', 'e']); gelijk('de resultaten staan er nog', await A.ev(`return document.querySelectorAll('#res [data-open]').length>2`), true);
});

// ---- grote letters, een klein scherm, en een telefoon op zijn kant ----
proef("De balk 'Op je kijklijst gezet': met grote letters staat de knop eronder, niet eroverheen", async ({ A }) => {
  await naar(A, 'start');
  for (const [b, h, letters] of [[390, 844, 100], [375, 667, 100], [320, 568, 100], [390, 844, 130], [320, 568, 130], [390, 844, 200], [320, 568, 200]]) {
    await maat(A, [b, h], letters); await A.ev(`(await import('/src/core/savebar.js')).saveBar('m1');${STIL}`);
    const [over, buiten, regels] = await A.ev(`const [, t, k]=$('#savebar').children,vak=e=>{const r=document.createRange();r.selectNodeContents(e);return r.getBoundingClientRect()},a=vak(t),b=vak(k),s=$('#savebar').getBoundingClientRect();return [a.right>b.left+1&&a.left<b.right&&a.bottom>b.top+1&&a.top<b.bottom,b.right>s.right||a.right>s.right,k.getBoundingClientRect().top>=t.getBoundingClientRect().bottom-1?2:1]`);
    gelijk(`${b} breed, letters ${letters}%: over elkaar, buiten de balk`, [over, buiten], [false, false]); if (b > 320 && letters === 100) gelijk('met gewone letters staat hij ernaast', regels, 1);
  }
});

proef('Elk gesprek past op de kleinste telefoon, ook een stemming en een film in een groep', async ({ A }) => {
  await maat(A, TELEFOONS[2]); await naar(A, 'vrienden-chat'); const ids = await A.ev(`return [...document.querySelectorAll('[data-gesprek]')].map(e=>e.dataset.gesprek)`); let kaarten = 0, gehad = false;
  for (const id of ids) {
    await naar(A, 'vrienden-chat'); const [over, n] = await A.ev(`click('[data-gesprek="${id}"]');await tot(()=>$('#panel .gesprek'));${STIL}const p=$('#panel');return [p.scrollWidth-p.clientWidth,p.querySelectorAll('.gstem,.gfilm').length]`); gelijk(`${id}: te breed`, over, 0); kaarten += n; if (gehad) continue;
    // de drie soorten kaarten, in een bericht van jou en in dat van een ander in een groep (daar staat zijn beeld naast)
    const mis = await A.ev(`const p=$('#panel'),li=[p.querySelector('.gb.jij'),[...p.querySelectorAll('.gb:not(.jij)')].find(e=>e.querySelector(':scope > .av'))];if(!li[0]||!li[1])return null;const mis=[];
      for(const e of li)for(const s of ['gmijn','gfilm','gstem']){const k=e.cloneNode(true);k.classList.add('breed');k.querySelector(':scope > div').innerHTML='<div class="'+s+'" style="min-height:60px"></div>';e.after(k);await w(30);const r=k.querySelector('.'+s).getBoundingClientRect(),q=e.parentElement.getBoundingClientRect(),x=Math.round(Math.max(q.left-r.left,r.right-q.right,p.scrollWidth-p.clientWidth));k.remove();if(x>0)mis.push(s+' van '+(e===li[0]?'jou':'een ander')+': '+x)}return mis`);
    if (mis) { gehad = true; gelijk(`kaarten in ${id}, punten buiten het gesprek`, mis, []) }
  }
  if (!kaarten || !gehad) throw new Error('geen film, stemming of groep gezien in een gesprek');
});

/** Een iPhone op zijn kant in Safari: links en rechts 59 punten waar de uitsparing en de ronde hoeken zitten. Daar mag geen tekst en geen knop staan, wel een foto. */
const LIGGEND = { breed: 852, hoog: 343, rand: 59 }, DELEN = [['start', 'ontdek', 'zoeken', 'zoeken-typen', 'film', 'film-invoer', 'persoon'], ['profiel', 'profiel-films', 'profiel-dagboek', 'lijst', 'instellingen', 'vrienden', 'vrienden-chat', 'gesprek', 'groep']];
for (const namen of DELEN) proef(`Een iPhone op zijn kant: niets achter de uitsparing (${namen[0]} en verder)`, async ({ A }) => {
  const { breed, hoog, rand } = LIGGEND; await maat(A, [breed, hoog]); await A.doe('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 21, left: rand, right: rand } });
  for (const naam of namen) {
    await naar(A, naam);
    const mis = await A.ev(`${STIL}const mis=[],zicht=e=>e.checkVisibility({opacityProperty:true,visibilityProperty:true})&&!e.closest('.vo,[inert]');
      const dicht=(r,wat)=>{if(r.width&&r.bottom>0&&r.top<innerHeight&&(r.left<${rand - 6}||r.right>innerWidth-${rand - 6}))mis.push(wat+' '+Math.round(r.left)+'-'+Math.round(r.right))};
      const l=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);while(l.nextNode()){const n=l.currentNode,p=n.parentElement;if(!n.nodeValue.trim()||p.closest('.hscroll,.ztijd,.straat,script,style')||!zicht(p))continue;const r=document.createRange();r.selectNodeContents(n);for(const q of r.getClientRects())dicht(q,'tekst "'+n.nodeValue.trim().slice(0,20)+'"')}
      for(const e of document.querySelectorAll('button svg,a svg'))if(!e.closest('.hscroll,.ztijd,.straat')&&zicht(e))dicht(e.getBoundingClientRect(),'knop '+(e.closest('button,a').getAttribute('aria-label')||e.closest('button,a').textContent.trim().slice(0,20)));return [...new Set(mis)].slice(0,6)`);
    gelijk(`${naam}: achter de uitsparing`, mis, []);
  }
  gelijk('het menu blijft even breed naast de uitsparing', await A.ev(`return [...document.querySelectorAll('#tabs button')].filter(e=>e.offsetParent).map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.left)>=${rand},Math.round(r.width)>=70]}).flat().every(Boolean)`), true);
});

// ---- draaien: een paar tegelijk ----
const alleen = optie('alleen', '').toLowerCase(), rij = proeven.filter(p => p.naam.toLowerCase().includes(alleen)), t0 = Date.now(); let mis = 0;
async function doe(p) {
  let o = null; const begin = Date.now();
  try {
    o = await opstelling({ een: true, account: true, films: true, ...p.opties }); if (!p.opties.uitgelogd) { await klaarzetten(o, 'telefoon'); await o.A.ev(`await tot(()=>!$('#intro'))`) }
    await p.fn(o); const f = o.A.fouten.filter(x => !/Sync mislukt|offline|Failed to fetch|AuthRetryable/i.test(x)); if (f.length) throw new Error('fouten in de console: ' + f.slice(0, 3).join(' | '));
    console.log(`goed    ${p.naam} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
  } catch (e) { mis++; console.log(`MIS     ${p.naam}\n        ${e.message}` + (o?.A.fouten.length ? `\n        console: ${o.A.fouten.slice(0, 3).join(' | ')}` : '')) }
  if (o) await o.weg();
}
await Promise.all(Array.from({ length: +optie('samen', 4) }, async () => { while (rij.length) await doe(rij.shift()) }));
console.log(`\n${mis ? mis + ' proef/proeven mis.' : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
await sluit(); process.exit(mis ? 1 : 0);
