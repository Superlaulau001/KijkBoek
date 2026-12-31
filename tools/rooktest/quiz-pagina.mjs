// Blijft de quizpagina rustig onder je vinger? Ze wordt steeds bijgewerkt (features/quiz/leven.js), terwijl jij leest of net ergens op tikt. In een echte Chrome,
// met verzonnen standen (nepquiz.mjs); er gaat niets naar buiten. Nodig: een dev-server (npm run dev).
//   node tools/rooktest/quiz-pagina.mjs http://localhost:5173/ [--maat=telefoon,telefoon-smal,laptop]
// - je leest onderaan en de stand verandert: wat je las blijft in elk beeldje op zijn plek, en bovenaan blijf je bovenaan
// - welke stand er ook binnenkomt, de groepen onder de kaart blijven staan
// - de knop onder je vinger blijft dezelfde knop, op dezelfde plek; 'Naar de chat' ook als je punten binnenkomen. Past de waarschuwing bij 'Afmelden' niet meer in
//   beeld (een kleine telefoon, grote letters), dan rolt de pagina precies zo ver dat je hem leest
// - de klok telt af zonder dat er verder iets wordt getekend
// - de schakelaar voor de herinneringen (in de app) schuift, en wordt niet vervangen
// - doe je mee, dan komt je hoofd één keer omhoog, en met 'Verminder beweging' niet; deed je al mee, dan zit het er gewoon
// - zonder vinkje wijst de knop naar het vinkje, en het staat er nog als je terugkomt van de spelregels
// - met een toetsenbord of VoiceOver raak je je plek niet kwijt
// - de titel past bij elk genre, in twee talen
// Exit 1 als er iets niet klopt. telefoon-smal draait met de letters op 130%.
import { startChrome } from './tabbladen-chrome.mjs';
import { klaarzetten } from './breed-schermen.mjs';
import { zetQuiz } from './nepquiz.mjs';

const args = process.argv.slice(2), url = args.find(a => !a.startsWith('--')), maten = (args.find(a => a.startsWith('--maat=')) || '--maat=telefoon,telefoon-smal,laptop').slice(7).split(',');
if (!url) { console.log('Gebruik: node tools/rooktest/quiz-pagina.mjs http://localhost:5173/'); process.exit(1) }

/** [eerst, daarna]: zoals een week echt loopt, en wat er tussendoor kan gebeuren. */
const STAPPEN = [['straks', 'open'], ['open', 'vol'], ['open', 'mee'], ['mee', 'films'], ['films', 'zaal'], ['zaal', 'bezig'], ['bezig', 'punten'], ['bezig', 'net-klaar'], ['net-klaar', 'punten'], ['punten', 'uitslag'], ['punten', 'gewonnen'], ['uitslag', 'voorbij'], ['mee', 'afgezegd'], ['films', 'uitgesloten'], ['te-weinig', 'open']];
const NAMEN = [...new Set([...STAPPEN.flat(), 'weinig', 'mee-alleen', 'laden'])];
/** Alle standen één keer opbouwen en onthouden. Daarna is een andere stand één verandering, net als wanneer de server iets nieuws stuurt. */
const LEER = `const bron=(await import('/src/features/quiz/bron.js')).bron,D=await import('/src/features/quiz/demo/bron.js?echt'),L=await import('/src/features/quiz/leven.js'),F=__kb.store.films,weet={};
  ${NAMEN.map(n => `${zetQuiz(n)}weet['${n}']={s:bron().stand(),nu:bron().nu(),all:F.all};`).join('\n  ')}
  window.__q={teken:L.teken,zet(naam,q){const w=weet[naam],s=q?{...w.s,quiz:{...w.s.quiz,...q}}:w.s;F.all=w.all;globalThis.__quizNep={uur:(w.nu-D.nu())/3600e3,stand:()=>s};L.teken()},
    /* de pagina in deze stand, helemaal bovenaan */
    async open(naam){__q.zet(naam);const S=await import('/src/core/sheets.js');if(S.topS()?.k!=='quiz'){for(let i=0;i<5&&!$('#sheet').hidden;i++){S.closeSheet();await w(400)}S.show({k:'quiz'});await w(600)}$('#panel').scrollTop=0;await w(40)},
    hoog:e=>Math.round(e.getBoundingClientRect().top*10)/10,
    /* wat er in beeld staat om te lezen, van boven naar beneden: [vak, tekst, het element] */
    lees(){const p=$('#panel'),van=$('.kopbalk',p).getBoundingClientRect().bottom,tot=($('.qdemo')||p).getBoundingClientRect().top;return [...p.querySelectorAll('.qpag > :not([data-deel="balk"]) :is(h2,p,button,li)')].filter(e=>{const r=e.getBoundingClientRect();return r.height&&r.top>=van&&r.bottom<=tot}).map(e=>[e.closest('[data-deel]').dataset.deel,e.textContent,e])}};return 1`;
/** Naar deze plek rollen, de stand veranderen, en in elk beeldje kijken waar het bovenste staat dat je las en dat er nog is. → hoe ver het hooguit van zijn plek was */
const LEES = (van, naar, deel) => `await __q.open('${van}');const p=$('#panel');p.scrollTop=(p.scrollHeight-p.clientHeight)*${deel};await w(40);const rol=p.scrollTop,was=__q.lees().map(([v,t,e])=>[v,t,__q.hoog(e)]);
  __q.zet('${naar}');const alles=[...p.querySelectorAll('.qpag :is(h2,p,button,li)')];let e,plek;for(const [v,t,y] of was){e=alles.find(x=>x.textContent===t&&x.closest('[data-deel]').dataset.deel===v&&x.getClientRects().length);if(e){plek=y;var wat=t;break}}
  if(!e)return {niets:true};let ver=0;for(const t0=performance.now();performance.now()-t0<140;){await new Promise(requestAnimationFrame);ver=Math.max(ver,Math.abs(__q.hoog(e)-plek))}
  return {ver:Math.round(ver*10)/10,rol,wat:wat.slice(0,30),eind:p.scrollHeight-p.clientHeight-p.scrollTop<1.5||p.scrollTop<1}`;

const { opstelling, sluit } = await startChrome(url, {}), mis = [], t0 = Date.now();
await Promise.all(maten.map(async maat => {
  const o = await opstelling({ account: true, een: true, films: true, vlaggen: [{ naam: 'goud', aan: true }] }), { A } = o, uit = [];
  const klopt = (wat, echt, moet) => { const goed = JSON.stringify(echt) === JSON.stringify(moet); uit.push(`${goed ? 'ok ' : 'MIS'} ${wat}${goed ? '' : `: ${JSON.stringify(echt)}, verwacht ${JSON.stringify(moet)}`}`); if (!goed) mis.push(`${maat}: ${wat}`) };
  try {
    await klaarzetten(o, maat); if (maat === 'telefoon-smal') await A.ev(`document.documentElement.style.fontSize='130%'`); await A.ev(LEER);

    // ---- je leest, en de stand verandert ----
    let echt = 0;
    for (const [van, naar] of STAPPEN) for (const deel of [.3, .6, 1]) {
      const r = await A.ev(LEES(van, naar, deel)); if (r.niets || r.rol < 8 || r.eind && r.ver > 1) continue;   // je bent nog bovenaan, of de pagina werd zo kort dat ze niet verder kan rollen
      if (r.rol > 20) echt++; if (r.ver > 1) klopt(`${van} wordt ${naar}, op ${deel * 100}%: '${r.wat}' blijft staan`, r.ver, 0);
    }
    klopt(`${echt} keer gerold: wat je las bleef staan`, maat === 'tablet' || echt >= STAPPEN.length * 2, true);   // op een tablet past de pagina bijna helemaal
    klopt('bovenaan blijf je bovenaan', await A.ev(`await __q.open('mee');for(const n of ['films','zaal','punten','uitslag'])__q.zet(n);await w(200);return $('#panel').scrollTop`), 0);

    // ---- de kaart bij Groepen. Met grote letters op een smalle telefoon loopt een enkele regel op de kaart door: daar schuift er dan wel iets ----
    if (maat !== 'telefoon-smal') klopt('welke stand er ook binnenkomt, je groepen blijven staan', await A.ev(`const S=await import('/src/core/sheets.js'),{setSetting}=await import('/src/core/settings.js');for(let i=0;i<5&&!$('#sheet').hidden;i++){S.closeSheet();await w(400)}__q.zet('laden');
      __kb.navigate('tab',{id:'sociaal'});await w(300);click('[data-soc="groepen"]');await w(500);const g=()=>__q.hoog($('#v-sociaal [data-groep]')),uit=[$('.qkaart').textContent.includes('Filmquiz')];
      for(const taal of ['en','nl']){setSetting('taal',taal);__q.zet('laden');await w(60);const y=g();for(const n of ${JSON.stringify(NAMEN)}){__q.zet(n);await w(30);if(g()!==y)uit.push(taal+' '+n)}}return uit`), [true]);

    // ---- de klok (qkomt: je hoofd dat net omhoog kwam, is dan klaar) ----
    const klok = await A.ev(`await __q.open('zaal');const los=new Set();let tikken=0;const kijk=new MutationObserver(l=>l.forEach(m=>{if(m.oldValue==='qkomt')return;const e=m.target.nodeType===1?m.target:m.target.parentElement;if(e?.closest('.qtot'))tikken++;else los.add([m.type,m.attributeName,e?.id||e?.className||e?.tagName].filter(Boolean).join(' '))}));
      kijk.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeOldValue:true});const was=$('.qpag .qtot').textContent;await w(3300);kijk.disconnect();return {los:[...los],telt:tikken>=3,anders:was!==$('.qpag .qtot').textContent,vorm:/^\\d+:\\d\\d$/.test(was)}`);
    klopt('de klok telt, en verder wordt er niets getekend', klok, { los: [], telt: true, anders: true, vorm: true });

    // ---- de knop onder je vinger ----
    klopt(`'Doe mee' blijft dezelfde knop, op dezelfde plek`, await A.ev(`await __q.open('weinig');const k=$('[data-act="quizDoeMee"]'),y=__q.hoog(k),uit=[];for(const n of [4,5,6,143,144,249]){__q.zet('weinig',{bezet:n});uit.push(k.isConnected&&k===$('[data-act="quizDoeMee"]')&&Math.abs(__q.hoog(k)-y)<=1)}return uit`), Array(6).fill(true));
    klopt(`'Afmelden' ook`, await A.ev(`await __q.open('mee');const k=$('[data-act="quizAfmelden"]'),y=__q.hoog(k),uit=[];for(const n of [145,160,250]){__q.zet('mee',{bezet:n});uit.push(k.isConnected&&Math.abs(__q.hoog(k)-y)<=1)}k.click();await w(600);uit.push(k.isConnected||$('[data-act="quizAfmelden"]').textContent.includes('Ja'));
      const over=$('#panel').getBoundingClientRect().bottom-$('#qzeker').getBoundingClientRect().bottom,weg=y-__q.hoog($('[data-act="quizAfmelden"]'));uit.push(over>=11&&(Math.abs(weg)<=1||weg>0&&over<=13)||[over,weg]);return uit`), Array(5).fill(true));
    klopt(`'Naar de chat' ook, als je punten binnenkomen`, await A.ev(`await __q.open('net-klaar');const k=$('[data-act="quizChat"]'),y=__q.hoog(k);__q.zet('punten');await w(60);return [k.isConnected,Math.abs(__q.hoog(k)-y)<=1,$('.qdoek').textContent.includes('1.486')]`), [true, true, true]);
    klopt('de schakelaar in de app schuift onder je vinger', await A.ev(`const {wekker}=await import('/src/core/wekker.js'),web={...wekker};Object.assign(wekker,{kan:()=>true,stand:async()=>'aan',vraag:async()=>'aan',plan:async()=>true,stil(){}});await __q.open('straks');
      const k=$('[data-act="quizHerinner"]'),y=__q.hoog(k),uit=[k.getAttribute('aria-checked')];for(let i=0;i<2;i++){k.click();await w(150);uit.push(k.isConnected&&Math.abs(__q.hoog(k)-y)<=1&&k.getAttribute('aria-checked'))}Object.assign(wekker,web);return uit`), ['false', 'true', 'false']);
    klopt(`'Volgende moment' in de balk staat de hele week op dezelfde plek`, await A.ev(`await __q.open('mee');globalThis.__quizNep=null;const D=await import('/src/features/quiz/demo/bron.js');D.vergeet();await D.doeMee('demo-0',true);await w(100);const rand=()=>{const r=$('[data-act="quizVerder"]').getBoundingClientRect();return [r.right,r.bottom].map(Math.round)},eerst=rand(),uit=[];
      for(let i=0;i<6;i++){$('[data-act="quizVerder"]').click();await w(120);const r=rand();uit.push(Math.abs(r[0]-eerst[0])<=1&&Math.abs(r[1]-eerst[1])<=1)}return uit`), Array(6).fill(true));

    // ---- het vinkje, de spelregels, en je hoofd ----
    const mee = async rust => {
      await A.doe('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: rust ? 'reduce' : 'no-preference' }] });
      return A.ev(`await __q.open('open');globalThis.__quizNep=null;const D=await import('/src/features/quiz/demo/bron.js');D.vergeet();__q.teken();let omhoog=0;const tel=e=>{if(e.animationName==='q-omhoog')omhoog++};document.addEventListener('animationstart',tel);const r={leeg:!$('.qrij .licht .av')};
        click('[data-act="quizDoeMee"]');await tot(()=>$('#q-akkoord'));await w(500);const knop=$('[data-act="quizMeeJa"]'),vink=$('#q-akkoord');r.uit=knop.getAttribute('aria-disabled');knop.click();await w(120);r.wijst=[!!$('.qvink.wijs'),document.activeElement===vink,!!$('#q-akkoord')];
        vink.click();await w(60);r.aan=knop.getAttribute('aria-disabled');const y=__q.hoog(vink);click('[data-act="quizRegels"]');await tot(()=>$('.poort-privacy iframe'));await w(300);__q.teken();click('[data-act="poortPrivacyDicht"]');await w(150);r.terug=[vink.isConnected,vink.checked,__q.hoog(vink)===y,knop.isConnected&&knop.getAttribute('aria-disabled')];
        knop.click();await tot(()=>$('.qstand h2')&&!$('#q-akkoord'));for(let i=0;i<8;i++){await w(150);globalThis.__quizNep={uur:0,stand:s=>({...s,quiz:{...s.quiz,bezet:s.quiz.bezet+i}})};__q.teken()}await w(1200);document.removeEventListener('animationstart',tel);
        r.omhoog=omhoog;r.zit=[!!$('.qrij .licht .av.jij'),$('.qstand h2').textContent,!!$('.qkomt')];globalThis.__quizNep=null;return r`);
    };
    const goed = { leeg: true, uit: 'true', wijst: [true, true, true], aan: 'false', terug: [true, true, true, 'false'], omhoog: 1, zit: [true, 'Je doet mee', false] };
    klopt('meedoen: het vinkje, de spelregels en één keer omhoog', await mee(false), goed); klopt(`met 'Verminder beweging' staat je hoofd er meteen`, await mee(true), { ...goed, omhoog: 0 });
    await A.doe('Emulation.setEmulatedMedia', { features: [] });
    klopt('deed je al mee, dan zit je hoofd er meteen', await A.ev(`let omhoog=0;const tel=e=>{if(e.animationName==='q-omhoog')omhoog++};document.addEventListener('animationstart',tel);await __q.open('laden');const eerst=!$('.qrij .av.jij');__q.zet('mee');await w(400);document.removeEventListener('animationstart',tel);return [eerst,!!$('.qrij .licht .av.jij'),omhoog]`), [true, true, 0]);

    // ---- waar je bent met een toetsenbord of VoiceOver ----
    klopt('de focus blijft staan, of gaat naar hoe het ervoor staat', await A.ev(`const waar=()=>{const e=document.activeElement;return e.dataset.act||(e.closest('.qstand')?'stand':e.tagName)},uit=[];document.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',bubbles:true}));
      await __q.open('open');$('[data-act="quizOefen"]').focus();__q.zet('mee');uit.push(waar());$('[data-act="quizAfmelden"]').focus();__q.zet('films');uit.push(waar());await __q.open('open');$('[data-act="quizDoeMee"]').focus();__q.zet('vol');uit.push(waar());return uit`), ['quizOefen', 'quizAfmelden', 'stand']);
    klopt(`na 'Win' sta je bij 'Je hebt gewonnen!', en de balk is altijd één rij`, await A.ev(`await __q.open('mee');globalThis.__quizNep=null;const D=await import('/src/features/quiz/demo/bron.js'),hoog=()=>$('.qdemo').getBoundingClientRect().height;D.vergeet();await D.doeMee('demo-0',true);await w(60);const y=hoog(),uit=[];
      for(let i=0;i<3;i++){D.volgendMoment();await w(60);uit.push(hoog()===y)}const k=$('[data-act="quizWon"]');k.focus();k.click();await w(100);return [...uit,document.activeElement.textContent,!!document.activeElement.closest('.qdoek')]`), [true, true, true, 'Je hebt gewonnen!', true]);

    // ---- de titel ----
    klopt('de titel past bij elk genre', await A.ev(`const {GENRES}=await import('/src/features/quiz/genres.js'),{setSetting}=await import('/src/core/settings.js'),uit=[];let keer=0;for(const taal of ['en','nl']){setSetting('taal',taal);await __q.open('straks');for(const genre of Object.keys(GENRES)){__q.zet('punten',{genre});
      const e=$('#panel .kopbalk .ktitel > :first-child');if(e.textContent.includes(': '))keer++;if(e.scrollWidth>e.clientWidth)uit.push(e.textContent)}}return [keer,uit]`), [36, []]);
    klopt('geen fouten in de browser', [...new Set(A.fouten)], []);
  } catch (e) { mis.push(`${maat}: ${e.message}`); uit.push('MIS ' + e.message) }
  console.log(`\n${maat}\n${uit.join('\n')}`); await o.weg();
}));
await sluit(); console.log(mis.length ? `\n${mis.length} mis (${Math.round((Date.now() - t0) / 1000)} s)` : `\nAlles goed (${Math.round((Date.now() - t0) / 1000)} s)`); process.exit(mis.length ? 1 : 0);
