// Je filmpas (flags.filmpas) in een echte Chrome: een account maken in drie stappen, de code uit je mail, en alles wat onderweg mis kan gaan. Daarna de pas zelf: je vier
// films, delen, je kleur en je naam, en een account van vóór de filmpas dat er een maakt.
// node tools/rooktest/filmpas.mjs <url van een dev-server> [--alleen=<deel van de naam>] [--foto=<map>]     Exit 1 als een proef mislukt.
// Nagebootste Supabase en TMDB met verzonnen films en mensen (nepleden.mjs): er gaat niets naar buiten, en ook geen mail.
import { mkdirSync, writeFileSync } from 'node:fs';
import { LAURA, MENSEN, SAM, sessieVan, sleep, startChrome } from './tabbladen-chrome.mjs';
import { zetMaat } from './breed-schermen.mjs';
import { CODE, nepLeden } from './nepleden.mjs';
import { NOOR, TYPEN, naarStap } from './pasmaken.mjs';
import { gelijk, klik, op, toets } from './plek.mjs';

const args = process.argv.slice(2), url = args.find(a => !a.startsWith('--')), optie = n => (args.find(a => a.startsWith(`--${n}=`)) || '').slice(n.length + 3), alleen = optie('alleen').toLowerCase(), foto = optie('foto');
if (!url) { console.log('Gebruik: node tools/rooktest/filmpas.mjs http://localhost:5173/'); process.exit(1) }
if (foto) mkdirSync(foto, { recursive: true });
const { opstelling, sluit } = await startChrome(url);
setTimeout(() => { console.log('\nTOTALE TIMEOUT (200 s), gestopt.'); sluit().then(() => process.exit(1)) }, 200e3).unref();

async function tot(t, wat, code, moet) { let nu; for (let i = 0; i < 140; i++) { nu = await t.ev(code); if (JSON.stringify(nu) === JSON.stringify(moet)) return; await sleep(50) } gelijk(wat, nu, moet) }
const plaat = async (t, naam) => { if (!foto) return; await sleep(500); const { data } = await t.doe('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${foto}/${naam}.png`, Buffer.from(data, 'base64')) };
/** Een server waar Sam nog geen account heeft. gestuurd = alles wat de app hem vertelde. stuk(regel) → [status, gegevens] als het mis moet gaan. */
function server(anders) {
  const s = nepLeden({ bezet: ['noor', 'noorvisser_'], sessieVan, nieuwMens: email => ({ id: SAM.id, email }), ...anders }); s.gestuurd = []; s.mis = () => null;
  s.stuk = (regel, body) => { s.gestuurd.push([regel, JSON.stringify(body)]); return s.mis(regel) }; return s;
}
const MAKEN = `await tot(()=>!$('#poort').hidden&&$('#poort .welkom')&&!$('#intro'),12000);click('#poort [data-poort="registreren"]');await tot(()=>$('#p-gebruikersnaam'));`;
/** Welke vraag er staat (zonder de letters die er nog naartoe onderweg zijn), en wat er op de pas staat: naam, gebruikersnaam, kleur, en of het een slotje is. */
const VRAAG = `return $('#poort').hidden?'binnen':$('#p-vraag')?.firstChild.data??$('#poort h2')?.textContent`, PAS = `const p=$('#poort .pas');return [p.querySelector('.pasnaam').firstChild.data,p.querySelector('.pasgnaam').firstChild.data,p.style.getPropertyValue('--pas'),!!p.querySelector('.pasoog').innerHTML.match(/rect/)]`;
/** Wat er op de pas in de app staat: naam, gebruikersnaam, kleur, een slotje (null = dat weten we niet), en de vier films ('' = een lege plek; null = hij staat dicht). */
const KAART = `const p=$('#panel .pas');return p&&[p.querySelector('.pasnaam').firstChild.data,p.querySelector('.pasgnaam').firstChild.data,p.style.getPropertyValue('--pas'),p.querySelector('.pasoog')?!!p.querySelector('.pasoog').innerHTML.match(/rect/):null,p.querySelector('.pasfilm')?[...p.querySelectorAll('.pasfilm')].map(b=>b.dataset.pasFilm?b.getAttribute('aria-label').replace(', weghalen',''):''):null]`;
const TITEL = `return $('#panel h1')?.textContent`, TOAST = `return $('#toast').textContent`, LEEG = ['', '', '', ''], ONTHOUDEN = `return (await import('/src/core/store/index.js')).store.films.all().map(d=>[d.t,d.rating??0,d.logs.length,!!d.fav]).sort()`;
/** Een film op de pas zetten: op een plus tikken, typen, en de eerste kiezen. */
const zetFilm = async (t, zoek) => { await klik(t, '#panel [data-act="pasKies"]'); await t.ev(`await tot(()=>$('#fp-zoek'));await w(350);$('#fp-zoek').focus()`); await letters(t, zoek); await t.ev(`await tot(()=>$('#fp-films .fpgevonden:not(.verouderd) [data-pas-nieuw]'),6000)`); await sleep(340); await klik(t, '#fp-films [data-pas-nieuw]'); await t.ev(`await tot(()=>!$('#fp-zoek'));await w(500)`) };
/** Laura is al ingelogd. Zo komt ze bij haar pas: Instellingen, en dan op haar naam. */
const naarPas = async t => { await t.ev(`__kb.navigate('tab',{id:'profiel'});await tot(()=>$('#tset'))`); await klik(t, '#tset'); await op(t, '/instellingen', 'settings'); await sleep(500); await klik(t, '#panel .inaam'); await op(t, '/instellingen/filmpas', 'settings instelling:filmpas'); await sleep(450) };
const onderNaam = `const b=$('#panel .inaam');return b&&[b.querySelector('b').textContent.replace(/\\u2060/g,''),b.querySelector('small')?.textContent??'']`;
const INGELOGD = { opties: { uitgelogd: false, account: true }, maat: 'telefoon' }, EIGEN = { [LAURA.id]: { gebruikersnaam: 'laura', weergavenaam: 'Laura', bio: 'Kijkt alles', openbaar: true, code: 'kx4p7tqm', created_at: '2026-12-31T10:00:00Z' } };
/** Films die ze al had, met een naam die ze zelf invulde: van vóór de filmpas. */
const ALHAD = `const F=await import('/src/core/films.js');for(const [id,t,r,fav] of [[880001,'De kaasdief',90,1],[880013,'Maanpost',80],[880015,'Tot de vos komt',100]]){const d=F.docFor({id,t});d.logs=[{d:'2026-12-01',r}];d.rating=r;if(fav)d.fav=1;await F.saveDoc(d)};await (await import('/src/features/profiel/mij-logic.js')).zetWoorden({naam:'Laura de Wit'})`;
const BINNEN = `await tot(()=>$('#poort').hidden,9000)`, OPSLAG = `return JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)])`, FOUT = `const f=$('#p-fout');return f.hidden?'':f.textContent`, FOCUS = `return document.activeElement?.id||''`;
const label = veld => `return [$('label[for="p-${veld}"]').firstChild.data,$('label[for="p-${veld}"]').classList.contains('mis'),document.activeElement.id==='p-${veld}']`;
const wis = async (t, n = 1) => { for (let i = 0; i < n; i++) for (const type of ['rawKeyDown', 'keyUp']) await t.doe('Input.dispatchKeyEvent', { type, key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 }) };
const typ = (t, tekst) => t.doe('Input.insertText', { text: tekst }), letters = async (t, tekst) => { for (const l of tekst) { await typ(t, l); await sleep(15) } };
/** Enter in een veld, zoals een toetsenbord of 'Ga' op je telefoon dat doet. */
const enter = async t => { await sleep(340); await t.doe('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await t.doe('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }) };

const proeven = [], proef = (naam, fn, { maat = 'laptop', opties = {}, leden = {} } = {}) => proeven.push({ naam, fn, maat, opties: { uitgelogd: true, ...opties }, leden });

proef('De hele weg, met alleen het toetsenbord: de pas vult zich terwijl je typt, en daarna ben je binnen', async ({ A, wereld: { leden } }) => {
  await A.ev(MAKEN); gelijk('je kunt meteen typen', await A.ev(FOCUS), 'p-naam'); gelijk('leeg', await A.ev(PAS), ['Je naam', '@gebruikersnaam', 'var(--pas-1)', false]); await letters(A, 'Noor Visser');
  await tot(A, 'de pas typt mee', PAS, ['Noor Visser', '@noorvisser', 'var(--pas-1)', false]); await klik(A, '[data-paskleur="4"]'); await tot(A, 'jouw kleur', PAS, ['Noor Visser', '@noorvisser', 'var(--pas-4)', false]); await A.ev(`$('#p-naam').focus()`);
  await enter(A); gelijk('Enter: eerst langs je gebruikersnaam', [await A.ev(VRAAG), await A.ev(FOCUS)], ['Van wie is deze pas?', 'p-gebruikersnaam']); await enter(A); await tot(A, 'stap 2', VRAAG, 'Wanneer ben je geboren?'); gelijk('de cursor staat klaar', await A.ev(FOCUS), 'p-dag'); await letters(A, '14031998'); await tot(A, 'springt zelf door', `return ['dag','maand','jaar'].map(k=>$('#p-'+k).value)`, ['14', '03', '1998']);
  await klik(A, '[data-wieziet="vrienden"]'); await tot(A, 'een slotje op de pas', PAS, ['Noor Visser', '@noorvisser', 'var(--pas-4)', true]); await A.ev(`$('#p-jaar').focus()`); await enter(A); await tot(A, 'stap 3', VRAAG, 'Hoe log je in?');
  await letters(A, 'Noor@Voorbeeld.example'); await enter(A); gelijk('door naar je wachtwoord, zonder te klagen', await A.ev(label('wachtwoord')), ['Wachtwoord', false, true]); await letters(A, 'film1234'); gelijk('nog niets verstuurd', leden.log, []); await enter(A); await tot(A, 'de code', VRAAG, 'Check je mail'); gelijk('je ziet waar hij heen ging', await A.ev(`return $('#poort .pmin > .pmuitleg').textContent`), 'We stuurden een code naar noor@voorbeeld.example.');
  const opslag = await A.ev(OPSLAG); if (/film1234|1998/.test(opslag)) throw new Error('je wachtwoord of je geboortedatum staat op het toestel: ' + opslag);
  await letters(A, CODE); await A.ev(BINNEN); gelijk('je pas is klaar, en VoiceOver leest dat voor', await A.ev(`return [$('#panel h1').firstChild.data!==undefined&&document.activeElement===$('#panel .fpklaar h1'),$('#panel .pas').classList.contains('vol')]`), [true, true]);
  await tot(A, 'alles staat erop', KAART, ['Noor Visser', '@noorvisser', 'var(--pas-4)', true, LEEG]); await toets(A, 'Escape'); await A.ev(`await tot(()=>$('#sheet').hidden)`); gelijk('de pas op de server', (({ gebruikersnaam, weergavenaam, openbaar }) => [gebruikersnaam, weergavenaam, openbaar])(leden.profielen[SAM.id]), ['noorvisser', 'Noor Visser', false]);
  gelijk('in de app', await A.ev(`const {mijnKleur}=await import('/src/features/filmpas/logic.js'),{mijnNaam}=await import('/src/features/profiel/mij-logic.js');return [mijnNaam(),mijnKleur(),location.pathname]`), ['Noor Visser', 4, '/']);
  // van je leeftijd hoort de server alleen dat je 16 bent
  gelijk('bij je account', Object.keys(leden.mensen[0].data), ['leeftijd16_op']); const alles = leden.gestuurd.map(g => g.join(' ')).join('\n'); if (/1998|geboren/.test(alles)) throw new Error('je geboortedatum ging naar de server: ' + alles);
  gelijk('je wachtwoord alleen bij het inloggen', leden.gestuurd.filter(([r, b]) => /film1234/.test(b)).map(([r]) => r), ['POST auth/signup', 'PUT auth/user']); const na = await A.ev(OPSLAG); if (/film1234|1998|kb-poort"|soc-pas/.test(na)) throw new Error('er bleef iets achter: ' + na);
});

proef('Er mist nog iets: het veld zegt zelf wat, en de cursor staat er al', async ({ A, wereld: { leden } }) => {
  await A.ev(MAKEN + TYPEN); await A.ev('await verder()'); gelijk('naam', await A.ev(label('naam')), ['Vul je naam in', true, true]); await A.ev(`typ('#p-naam','N')`); gelijk('weer gewoon', (await A.ev(label('naam'))).slice(0, 2), ['Naam', false]);
  await A.ev('await verder()'); gelijk('een letter is te kort voor een gebruikersnaam', await A.ev(label('gebruikersnaam')), ['Nog 2 tekens', true, true]); gelijk('VoiceOver hoort ook welk veld', await A.ev(`return $('#p-gebruikersnaam').getAttribute('aria-label')`), 'Gebruikersnaam. Nog 2 tekens');
  await A.ev(`typ('#p-gebruikersnaam','Noor V!');await verder('#p-dag')`); await A.ev('await verder()'); gelijk('datum', [await A.ev(FOUT), await A.ev(FOCUS)], ['Vul je geboortedatum in.', 'p-dag']);
  await A.ev(`typ('#p-dag','31');typ('#p-maand','2');typ('#p-jaar','1998')`); gelijk('die dag bestaat niet', await A.ev(FOUT), 'Deze datum klopt niet.'); await A.ev('await verder()'); gelijk('de cursor', await A.ev(FOCUS), 'p-dag'); await A.ev(`typ('#p-dag','28')`); gelijk('nu wel', await A.ev(FOUT), '');
  await A.ev(`await verder('#p-email');await verder()`); gelijk('e-mail', await A.ev(label('email')), ['Vul je e-mailadres in', true, true]); await A.ev(`typ('#p-email','noor@voorbeeld');await verder()`); gelijk('half', await A.ev(label('email')), ['Dit adres klopt niet', true, true]);
  await A.ev(`typ('#p-email','noor@voorbeeld.example');typ('#p-wachtwoord','film')`); gelijk('terwijl je typt, zonder rood', (await A.ev(label('wachtwoord'))).slice(0, 2), ['Nog 4 tekens', false]); await A.ev(`typ('#p-wachtwoord','filmfilm');await verder()`); gelijk('cijfer', await A.ev(label('wachtwoord')), ['Zet er ook een cijfer in', true, true]);
  gelijk('oog', await A.ev(`click('#poort [data-act="pasOog"]');const uit=[$('#p-wachtwoord').type];click('#poort [data-act="pasOog"]');return [...uit,$('#p-wachtwoord').type]`), ['text', 'password']); gelijk('er is nog niets verstuurd', leden.log, []);
});

proef('Op je telefoon gaat Volgende op het toetsenbord naar het volgende veld. Na je gebruikersnaam gaat het toetsenbord weg: eronder kies je je kleur', async ({ A }) => {
  await A.ev(MAKEN); gelijk('er komt niet meteen een toetsenbord', await A.ev(FOCUS), 'p-vraag'); await klik(A, '#p-naam'); await enter(A); gelijk('leeg: dan zegt het veld wat er mist', await A.ev(label('naam')), ['Vul je naam in', true, true]);
  await letters(A, 'Noor Visser'); await enter(A); gelijk('naar je gebruikersnaam', [await A.ev(FOCUS), await A.ev(`return $('#p-gebruikersnaam').value`)], ['p-gebruikersnaam', 'noorvisser']); await enter(A); gelijk('het toetsenbord is weg, en je bent er nog', [await A.ev(FOCUS), await A.ev(VRAAG)], ['', 'Van wie is deze pas?']);
  gelijk('wat er op de toets staat', await A.ev(`return ['naam','gebruikersnaam'].map(k=>$('#p-'+k).enterKeyHint)`), ['next', 'done']); await klik(A, '#p-knop'); await tot(A, 'stap 2', VRAAG, 'Wanneer ben je geboren?');
}, { maat: 'telefoon' });

proef('Je geboortedatum vlot intikken op een telefoon: alle cijfers komen aan, en het toetsenbord wisselt pas van vakje als je even wacht', async ({ A }) => {
  const HIER = `const v=[...document.querySelectorAll('#poort .idatum input')];return [v.map(x=>x.value).join('-'),v.find(x=>getComputedStyle(x).boxShadow!=='none')?.id??'',document.activeElement?.id??'']`;
  await A.ev(MAKEN + naarStap('geboren')); await klik(A, '#p-dag'); for (const c of '0512') await typ(A, c); gelijk('de ring loopt mee', await A.ev(HIER), ['05-12-', 'p-jaar', 'p-dag']); await tot(A, 'even gewacht', HIER, ['05-12-', 'p-jaar', 'p-jaar']);
  await klik(A, '#p-dag'); await wis(A, 2); for (const c of '14') await typ(A, c); await wis(A); gelijk('wissen haalt je laatste cijfer weg', await A.ev(HIER), ['14--', 'p-maand', 'p-dag']); await wis(A); await wis(A);
  gelijk('alles weer leeg', await A.ev(HIER), ['--', 'p-dag', 'p-dag']); for (const c of '31021998') await typ(A, c); gelijk('die dag bestaat niet', [await A.ev(FOUT), (await A.ev(HIER))[0]], ['Deze datum klopt niet.', '31-02-1998']);
  await klik(A, '#p-knop'); gelijk('terug op de dag', await A.ev(HIER), ['31-02-1998', 'p-dag', 'p-dag']); await sleep(900); for (const c of '28') await typ(A, c); gelijk('nu klopt hij', [await A.ev(FOUT), (await A.ev(HIER))[0]], ['', '28-02-1998']);
  await klik(A, '#p-jaar'); await wis(A); await typ(A, '9'); gelijk('klaar: het toetsenbord gaat weg', await A.ev(FOCUS), ''); await klik(A, '#p-knop'); await tot(A, 'stap 3', VRAAG, 'Hoe log je in?');
}, { maat: 'telefoon' });

proef('Te jong: je leest wanneer je welkom bent, en er blijft niets van je staan', async ({ A, wereld: { leden } }) => {
  const jaar = new Date().getFullYear() - 10; await A.ev(MAKEN + naarStap('geboren')); await A.ev(TYPEN + `typ('#p-dag','14');typ('#p-maand','3');typ('#p-jaar','${jaar}')`); gelijk('de zin', await A.ev(FOUT), `Fillem is er vanaf 16 jaar. Op 14 maart ${jaar + 16} ben je welkom.`); await tot(A, 'de knop', `return $('#p-knop .dwoord').firstChild.data`, 'Tot dan');
  await A.ev('await verder()'); await tot(A, 'terug bij het begin', `return [$('#poort h2')?.textContent,$('#p-melding')?.textContent]`, ['Inloggen', 'We hebben niets van je bewaard.']); gelijk('niets op het toestel', /Noor|2016|noorvisser/.test(await A.ev(OPSLAG)), false); gelijk('niets verstuurd', leden.log, []);
  await A.ev(`click('#poort [data-poort="registreren"]');await tot(()=>$('#p-naam'))`); gelijk('ook niet in het geheugen', await A.ev(`return [$('#p-naam').value,$('#p-gebruikersnaam').value]`), ['', '']);
});

proef('Een snelle dubbeltik op Volgende slaat geen stap over en geeft geen foutmelding', async ({ A }) => {
  await A.ev(MAKEN + TYPEN + `typ('#p-naam','Noor Visser');await w(330)`); await klik(A, '#p-knop'); await klik(A, '#p-knop', { clickCount: 2 }); await sleep(60); gelijk('stap 2, zonder fout', [await A.ev(VRAAG), await A.ev(FOUT)], ['Wanneer ben je geboren?', '']);
  await A.ev(`click('#p-knop');click('#p-knop')`); gelijk('nog steeds', await A.ev(VRAAG), 'Wanneer ben je geboren?');
});

proef('Je gebruikersnaam is bezet: dat hoor je meteen na de code, en je kiest een andere', async ({ A, wereld: { leden } }) => {
  await A.ev(MAKEN + naarStap('code', { gebruikersnaam: 'noor', wie: 'vrienden' })); await A.ev(TYPEN + `typ('#p-code','${CODE}')`); await tot(A, 'de vraag', VRAAG, 'Kies een andere gebruikersnaam'); await plaat(A, 'bezet');
  gelijk('welke, en de cursor staat er', await A.ev(label('gebruikersnaam')), ['@noor is al bezet', true, true]); gelijk('geen vinkje', await A.ev(`return !!$('#p-gebruikersnaam').closest('.ivak').querySelector('.ivring.aan')`), false);
  await A.ev(`typ('#p-gebruikersnaam','admin')`); await tot(A, 'mag niet', label('gebruikersnaam'), ['@admin mag niet', true, true]); await A.ev(`typ('#p-gebruikersnaam','noor_v')`); await tot(A, 'vrij', label('gebruikersnaam'), ['Gebruikersnaam', false, true]); await A.ev('await verder()'); await A.ev(BINNEN);
  gelijk('op de server', [leden.profielen[SAM.id].gebruikersnaam, leden.profielen[SAM.id].openbaar], ['noor_v', false]);
});

proef('Je kiest die andere naam liever later: je bent gewoon binnen, en je pas wacht op je', async ({ A, wereld: { leden } }) => {
  await A.ev(MAKEN + naarStap('code', { gebruikersnaam: 'noor' })); await A.ev(TYPEN + `typ('#p-code','${CODE}')`); await tot(A, 'de vraag', VRAAG, 'Kies een andere gebruikersnaam'); await A.ev(`click('#poort [data-act="pasLater"]')`); await A.ev(BINNEN); gelijk('nog geen profiel', leden.profielen[SAM.id], undefined);
  await A.herlaad(); await sleep(1500); gelijk('de app vraagt niet steeds om dezelfde naam', leden.log.filter(l => l === 'POST rpc/maak_profiel').length, 1); gelijk('hij wacht', await A.ev(`return (await import('/src/features/filmpas/maken.js')).pasWacht()?.fout`), 'naam-bezet');
  // op je naam in Instellingen maak je hem af: wat je al koos staat er nog
  await naarPas(A); await tot(A, 'de pagina', TITEL, 'Maak je filmpas af'); await tot(A, 'met wat je al koos', KAART, ['Noor Visser', '@noor', 'var(--pas-4)', false, null]); gelijk('en waarom', await A.ev(`return $('label[for="fp-gebruikersnaam"]').firstChild.data`), '@noor is al bezet'); await plaat(A, 'afmaken');
  await A.ev(`$('#fp-gebruikersnaam').select()`); await letters(A, 'noor_v'); await sleep(340); await klik(A, '#panel #fp .doe'); await tot(A, 'je pas', KAART, ['Noor Visser', '@noor_v', 'var(--pas-4)', false, LEEG]); gelijk('op de server', leden.profielen[SAM.id].gebruikersnaam, 'noor_v');
});

proef('De app gaat dicht terwijl je in je mail kijkt: verder waar je was, met je pas', async ({ A, wereld: { leden } }) => {
  await A.ev(MAKEN + naarStap('code', { wie: 'vrienden', kleur: 6 })); await A.herlaad(); await tot(A, 'het codescherm', VRAAG, 'Check je mail'); gelijk('je pas', await A.ev(PAS), ['Noor Visser', '@noorvisser', 'var(--pas-6)', true]);
  gelijk('je wachtwoord vraagt hij nog eens', await A.ev(`return [!!$('#p-wachtwoord'),$('#p-wachtwoord').value]`), [true, '']); await plaat(A, 'code-opnieuw'); await A.ev(TYPEN + `typ('#p-code','00000000')`); gelijk('na de code naar je wachtwoord', await A.ev(FOCUS), 'p-wachtwoord');
  await A.ev(`typ('#p-wachtwoord','film5678');await verder()`); await tot(A, 'foute code', FOUT, 'Die code klopt niet of is verlopen. Vraag een nieuwe aan.'); gelijk('de vakjes zijn weer leeg, en je kunt meteen typen', await A.ev(`return [$('#p-code').value,document.activeElement.id]`), ['', 'p-code']);
  await A.ev(`click('#poort [data-act="poortOpnieuw"]')`); await tot(A, 'opnieuw', `return $('#poort [data-act="poortOpnieuw"] span').firstChild.data`, 'Opnieuw gestuurd'); gelijk('mails', leden.mails.length, 2);
  await A.ev(`typ('#p-code','${CODE}')`); await A.ev(BINNEN); gelijk('alles klopt', [leden.mensen[0].wachtwoord, leden.profielen[SAM.id].gebruikersnaam, leden.profielen[SAM.id].openbaar], ['film5678', 'noorvisser', false]);
});

proef('De server haalt je pas niet: je bent binnen, en later komt hij er vanzelf alsnog, met Alleen vrienden', async ({ A, wereld: { leden } }) => {
  await A.ev(MAKEN + naarStap('code', { wie: 'vrienden' })); leden.mis = r => (r === 'POST rpc/maak_profiel' ? [500, { message: 'stuk' }] : null); await A.ev(TYPEN + `typ('#p-code','${CODE}')`); await A.ev(BINNEN); gelijk('nog geen profiel', leden.profielen[SAM.id], undefined);
  gelijk('je naam staat al in de app', await A.ev(`return (await import('/src/features/profiel/mij-logic.js')).mijnNaam()`), 'Noor Visser'); leden.mis = r => (r === 'PATCH profielen' ? [500, { message: 'stuk' }] : null);
  await A.ev(`for(const s of ['offline','online'])window.dispatchEvent(new Event(s))`); await tot(A, 'half klaar', `return (await import('/src/features/filmpas/maken.js')).pasWacht()?.gemaakt`, true); gelijk('nog openbaar', leden.profielen[SAM.id].openbaar, true);
  leden.mis = () => null; await A.herlaad(); await A.ev(`await tot(async()=>!(await import('/src/features/filmpas/maken.js')).pasWacht(),9000)`); gelijk('na opnieuw openen klaar', [leden.profielen[SAM.id].openbaar, leden.log.filter(l => l === 'POST rpc/maak_profiel').length], [false, 2]);
});

proef('Inloggen met een account dat er al is: er verandert niets, ook niet als je net een pas invulde', async ({ A, wereld: { leden } }) => {
  await A.ev(MAKEN + naarStap('gegevens')); await A.ev(`history.back()`); await tot(A, 'terug', VRAAG, 'Wanneer ben je geboren?'); await A.ev(`history.back()`); await tot(A, 'nog eens', VRAAG, 'Van wie is deze pas?'); await A.ev(`click('#poort [data-poort="inloggen"]');await tot(()=>!$('#p-naam')&&$('#p-wachtwoord'));$('#p-email').value='${SAM.email}';$('#p-wachtwoord').value='geheim123';click('#p-knop')`);
  await A.ev(BINNEN); await sleep(600); gelijk('de server', [leden.log.filter(l => /profiel/.test(l) && !/^GET/.test(l)), leden.profielen[SAM.id].weergavenaam], [[], 'Sam de Vries']); gelijk('niets klaargezet', await A.ev(`return (await import('/src/features/filmpas/maken.js')).pasWacht()`), null);
}, { leden: { mensen: [SAM], profielen: { [SAM.id]: { gebruikersnaam: 'sam', weergavenaam: 'Sam de Vries', openbaar: true, code: 'kx4p7tqm' } } } });

proef('Er is al een account met dit adres: dan komt er geen mail, en brengt de zin eronder je naar Inloggen', async ({ A, wereld: { leden } }) => {
  await A.ev(MAKEN + naarStap('code', { email: SAM.email })); gelijk('de zin', await A.ev(`return $('#poort .pmklein').textContent`), 'Niets gekregen? Kijk ook bij je spam. Is er al een account met dit adres, dan sturen we niets: log dan in.');
  await A.ev(`click('#poort .pmklein [data-poort="inloggen"]');await tot(()=>$('#poort h2'))`); gelijk('je adres staat er al', await A.ev(`return $('#p-email').value`), SAM.email); await A.ev(`$('#p-wachtwoord').value='geheim123';click('#p-knop')`); await A.ev(BINNEN); await sleep(500); gelijk('geen nieuwe pas', leden.log.includes('POST rpc/maak_profiel'), false);
}, { leden: { mensen: [SAM] } });

proef('Terug: met de pijl, met de knop van de browser en met Escape, één stap tegelijk. Wat je invulde staat er nog', async ({ A }) => {
  await A.ev(`await tot(()=>$('#poort').hidden||$('#poort [data-act="rondkijken"]'),12000);click('#poort [data-act="rondkijken"]');${BINNEN};click('#v-zoek [data-naar-poort]')`); await A.ev(`await tot(()=>$('#p-form'));if(!$('#p-naam'))click('#poort [data-poort="registreren"]')`);
  await A.ev(naarStap('code')); await A.ev(`history.back()`); await tot(A, 'browser', VRAAG, 'Hoe log je in?'); gelijk('ingevuld', await A.ev(`return [$('#p-email').value,$('#p-wachtwoord').value]`), [NOOR.email, NOOR.wachtwoord]); await klik(A, '.pmterug'); await tot(A, 'pijl', VRAAG, 'Wanneer ben je geboren?');
  gelijk('je geboortedatum is al vergeten, maar hij hoeft ook niet nog eens', await A.ev(TYPEN + `const leeg=$('#p-jaar').value;await verder('#p-email');return leeg`), ''); await toets(A, 'Escape'); await tot(A, 'Escape', VRAAG, 'Wanneer ben je geboren?'); await toets(A, 'Escape'); await tot(A, 'nog eens', VRAAG, 'Van wie is deze pas?');
  gelijk('je naam', await A.ev(`return $('#p-naam').value`), 'Noor Visser'); await klik(A, '.pmterug'); await A.ev(BINNEN); await op(A, '/');
}, { opties: { bezoeker: true } });

proef('Met Verminder beweging beweegt er niets, en werkt alles hetzelfde', async ({ A, wereld: { leden } }) => {
  await A.doe('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await A.herlaad(); await A.ev(MAKEN + `window.__beweegt=[];const an=Element.prototype.animate;Element.prototype.animate=function(k,o){window.__beweegt.push(this.className||this.tagName);return an.call(this,k,o)}`);
  await A.ev(naarStap('binnen') + `await tot(()=>$('#panel .fpklaar'));await w(300)`); gelijk('bewegingen', await A.ev(`return window.__beweegt`), []); gelijk('de pas', leden.profielen[SAM.id].gebruikersnaam, 'noorvisser');
  await zetFilm(A, 'maanpost'); await sleep(340); await klik(A, '#panel [data-pas-film]'); await tot(A, 'eraf', TOAST, 'Maanpost is geen favoriet meer'); await klik(A, '#panel .doe'); await op(A, '/'); await naarPas(A); await klik(A, '#panel [data-paskleur="2"]'); await sleep(200); gelijk('ook daarna niet', await A.ev(`return window.__beweegt`), []);
});

// ---------- je pas als hij er is ----------
proef('Je pas is klaar: vier films erop, er weer een af, delen, en met de knop ben je op Start', async ({ A, wereld: { leden } }) => {
  await A.ev(MAKEN + naarStap('binnen')); await tot(A, 'de titel', `return $('#panel h1')?.textContent`, 'Je pas is klaar'); await plaat(A, 'klaar'); gelijk('in beeld zonder te rollen', await A.ev(`return [$('#panel').scrollHeight<=$('#panel').clientHeight,innerHeight-$('#panel .doe').getBoundingClientRect().bottom>=20]`), [true, true]);
  await zetFilm(A, 'maanpost'); gelijk('erop', (await A.ev(KAART))[4], ['Maanpost', '', '', '']); for (const f of ['kaasdief', 'perron', 'vos']) await zetFilm(A, f); gelijk('vier', (await A.ev(KAART))[4], ['Maanpost', 'De kaasdief', 'Perron 5a', 'Tot de vos komt']);
  gelijk('de uitleg', await A.ev(`return $('#panel .iuitleg').textContent`), 'Je vier favorieten staan erop. Je pas vind je terug in Instellingen.'); await plaat(A, 'vier');
  await A.ev(`navigator.canShare=()=>false;click('#panel [data-act="pasDeel"]');await tot(()=>window.__lastCard,9000)`); await tot(A, 'gedeeld', TOAST, 'Plaatje klaar'); gelijk('een plaatje', await A.ev(`const b=await createImageBitmap(window.__lastCard);return [b.width,b.height]`), [1080, 1920]);
  await sleep(340); await klik(A, '#panel [data-pas-film]'); await tot(A, 'eraf', TOAST, 'Maanpost is geen favoriet meer'); gelijk('de rest schuift op', (await A.ev(KAART))[4], ['De kaasdief', 'Perron 5a', 'Tot de vos komt', '']); gelijk('en laat niets achter', (await A.ev(ONTHOUDEN)).map(f => f[0]), ['De kaasdief', 'Perron 5a', 'Tot de vos komt']);
  await klik(A, '#panel [data-act="lbStart"]'); await tot(A, 'Letterboxd', `return (await import('/src/core/sheets.js')).topS()?.k`, 'lbStart'); await sleep(500); await toets(A, 'Escape'); await tot(A, 'en terug', `return (await import('/src/core/sheets.js')).topS()?.k`, 'pasKlaar'); await sleep(500);
  await klik(A, '#panel .doe'); await op(A, '/'); await A.ev(`await tot(()=>$('#sheet').hidden)`); gelijk('op Profiel dezelfde favorieten', await A.ev(`const {favs,titelVan}=await import('/src/core/films.js');return favs().map(titelVan)`), ['De kaasdief', 'Perron 5a', 'Tot de vos komt']);
  await A.herlaad(); await sleep(700); gelijk('je ziet dit scherm maar één keer', await A.ev(`return $('#sheet').hidden`), true); gelijk('de server', leden.log.filter(l => l === 'POST rpc/maak_profiel').length, 1);
}, { maat: 'telefoon' });

proef('Een account van vóór de filmpas: er verandert niets, en op je naam in Instellingen maak je er een', async ({ A, wereld: { leden } }) => {
  await A.ev(ALHAD); const had = await A.ev(ONTHOUDEN); await A.herlaad(); await sleep(900); gelijk('de app maakt er niet vanzelf een', leden.log.filter(l => /profiel/.test(l) && !/^GET/.test(l)), []);
  await A.ev(`__kb.navigate('tab',{id:'profiel'});await tot(()=>$('#tset'))`); await klik(A, '#tset'); await tot(A, 'bovenaan Instellingen', onderNaam, ['Laura de Wit', 'Maak je filmpas']); gelijk('zonder profiel valt er niets te kiezen', await A.ev(`return !!$('#panel [data-instel="zichtbaar"]')`), false);
  await sleep(400); await klik(A, '#panel .inaam'); await tot(A, 'de pagina', TITEL, 'Maak je filmpas'); await tot(A, 'je naam staat er al', KAART, ['Laura de Wit', '@lauradewit', 'var(--pas-1)', false, null]); await sleep(450); await plaat(A, 'maak');
  const naam = `return [$('label[for="fp-gebruikersnaam"]').firstChild.data,$('label[for="fp-gebruikersnaam"]').classList.contains('mis')]`; await A.ev(`$('#fp-gebruikersnaam').select()`); await letters(A, 'Noor'); await tot(A, 'bezet', naam, ['@noor is al bezet', true]); gelijk('kleine letters', await A.ev(`return $('#fp-gebruikersnaam').value`), 'noor');
  await klik(A, '#fp .doe'); await sleep(500); gelijk('dan kan het niet', [await A.ev(TITEL), leden.profielen[LAURA.id], await A.ev(FOCUS)], ['Maak je filmpas', undefined, 'fp-gebruikersnaam']); await A.ev(`$('#fp-gebruikersnaam').select()`); await letters(A, 'laura_dw'); await tot(A, 'vrij', naam, ['Gebruikersnaam', false]);
  await sleep(340); await klik(A, '#panel [data-paskleur="6"]'); await sleep(340); await klik(A, '#panel [data-wieziet="vrienden"]'); await tot(A, 'de pas doet mee', KAART, ['Laura de Wit', '@laura_dw', 'var(--pas-6)', true, null]); await sleep(340); await klik(A, '#panel #fp .doe'); await tot(A, 'je pas', TITEL, 'Je filmpas');
  await tot(A, 'met je favoriet er al op', KAART, ['Laura de Wit', '@laura_dw', 'var(--pas-6)', true, ['De kaasdief', '', '', '']]); await plaat(A, 'gemaakt'); gelijk('de server', (({ gebruikersnaam, weergavenaam, openbaar }) => [gebruikersnaam, weergavenaam, openbaar])(leden.profielen[LAURA.id]), ['laura_dw', 'Laura de Wit', false]);
  await klik(A, '#panel [data-act="back"]'); await tot(A, 'terug op de lijst', onderNaam, ['Laura de Wit', '@laura_dw']); gelijk('wie ziet je films', await A.ev(`return $('#panel [data-instel="zichtbaar"] .irwaarde').textContent`), 'Alleen vrienden'); gelijk('je films, sterren en favorieten', await A.ev(ONTHOUDEN), had);
}, { ...INGELOGD, leden: { mensen: MENSEN } });

proef('Je pas in Instellingen: een andere kleur, een andere naam, en de pagina heeft een eigen adres', async ({ A, wereld: { leden } }) => {
  await naarPas(A); await tot(A, 'je pas', KAART, ['Laura', '@laura', 'var(--pas-1)', false, LEEG]); await klik(A, '#panel [data-paskleur="3"]'); await tot(A, 'de kleur', KAART, ['Laura', '@laura', 'var(--pas-3)', false, LEEG]); await sleep(300); await A.herlaad(); await op(A, '/instellingen/filmpas', 'settings instelling:filmpas');
  await tot(A, 'na verversen', KAART, ['Laura', '@laura', 'var(--pas-3)', false, LEEG]); await sleep(400); await klik(A, '#panel [data-act="profielBewerken"]'); await A.ev(`await tot(()=>$('#pf-weergavenaam'));await w(450)`); gelijk('zonder een zin over jezelf: die leest nu niemand', await A.ev(`return !!$('#pf-bio')`), false);
  await A.ev(`$('#pf-weergavenaam').select()`); await letters(A, 'Laura Smit'); await klik(A, '#panel [data-act="profielOpslaan"]'); await tot(A, 'op je pas', KAART, ['Laura Smit', '@laura', 'var(--pas-3)', false, LEEG]); gelijk('de server, en je zin staat er nog', [leden.profielen[LAURA.id].weergavenaam, leden.profielen[LAURA.id].bio], ['Laura Smit', 'Kijkt alles']);
  gelijk('in de app heet je ook zo', await A.ev(`return (await import('/src/features/profiel/mij-logic.js')).mijnNaam()`), 'Laura Smit'); await A.ev(`await w(500);history.back()`); await tot(A, 'op de lijst', onderNaam, ['Laura Smit', '@laura']); await sleep(400); await klik(A, '#panel .inpen'); await op(A, '/instellingen', 'settings mij'); await A.ev(`await tot(()=>$('#panel [data-act="profielBewerken"]'))`);
}, { ...INGELOGD, leden: { mensen: MENSEN, profielen: EIGEN } });

proef('Twee tabbladen: zet je in het ene je oude kleur terug, dan verandert je pas in het andere mee', async ({ A, B }) => {
  const kleur = `const p=$('#panel .pas');return p&&[p.style.getPropertyValue('--pas'),$('#panel [data-paskleur][aria-pressed="true"]')?.dataset.paskleur]`;
  for (const t of [A, B]) { await naarPas(t); await tot(t, 'je pas', kleur, ['var(--pas-1)', '1']) }
  await klik(A, '#panel [data-paskleur="3"]'); for (const t of [A, B]) await tot(t, 'een andere kleur', kleur, ['var(--pas-3)', '3']); await sleep(400);
  await klik(B, '#panel [data-paskleur="1"]'); for (const t of [B, A]) await tot(t, t === A ? 'A volgt B' : 'B zet hem terug', kleur, ['var(--pas-1)', '1']);
}, { opties: { ...INGELOGD.opties, een: false }, maat: 'telefoon', leden: { mensen: MENSEN, profielen: EIGEN } });

proef('De server werkt niet mee: dat staat er, Nu proberen helpt, en anders komt je pas vanzelf', async ({ A, wereld: { leden } }) => {
  await A.ev(ALHAD); await naarPas(A); await tot(A, 'het formulier', TITEL, 'Maak je filmpas'); leden.mis = r => (r === 'POST rpc/maak_profiel' ? [500, { message: 'stuk' }] : null); await klik(A, '#panel #fp .doe'); const wacht = `return [/^\\s*Je filmpas komt eraan/.test($('#panel .fpwacht')?.textContent),$('#panel [data-act="pasNu"] .dwoord')?.firstChild.data]`;
  await tot(A, 'hij wacht', wacht, [true, 'Nu proberen']); await plaat(A, 'wacht'); await sleep(400); await klik(A, '#panel [data-act="pasNu"]'); await tot(A, 'nog steeds stuk', TOAST, 'Er ging iets mis. Probeer het nog eens.'); await tot(A, 'hij wacht nog', wacht, [true, 'Nu proberen']);
  leden.mis = () => null; await sleep(400); await klik(A, '#panel [data-act="pasNu"]'); await tot(A, 'gelukt', KAART, ['Laura de Wit', '@lauradewit', 'var(--pas-1)', false, ['De kaasdief', '', '', '']]); gelijk('één profiel', leden.profielen[LAURA.id].gebruikersnaam, 'lauradewit');
}, { ...INGELOGD, leden: { mensen: MENSEN } });

proef('Zonder internet: je pas maken wacht, en zodra het er weer is klapt hij vanzelf open', async ({ A, wereld: { leden } }) => {
  await A.ev(ALHAD); await naarPas(A); await tot(A, 'het formulier', TITEL, 'Maak je filmpas'); leden.mis = r => (/profiel/.test(r) ? [503, { message: 'weg' }] : null); await klik(A, '#panel #fp .doe'); await A.ev(`await tot(()=>$('#panel .fpwacht'),9000)`);
  leden.mis = () => null; await A.ev(`for(const s of ['offline','online'])window.dispatchEvent(new Event(s))`); await tot(A, 'vanzelf', KAART, ['Laura de Wit', '@lauradewit', 'var(--pas-1)', false, ['De kaasdief', '', '', '']]); gelijk('titel', await A.ev(TITEL), 'Je filmpas');
}, { ...INGELOGD, leden: { mensen: MENSEN } });

const rij = proeven.filter(p => p.naam.toLowerCase().includes(alleen)), t0 = Date.now(); let mis = 0;
async function doe(p) {
  let o = null; const begin = Date.now();
  try {
    o = await opstelling({ een: true, films: true, leden: server(p.leden), ...p.opties }); await zetMaat(o, p.maat); await o.A.ev(`(await import('/src/core/settings.js')).setSetting('taal','nl')`); await o.A.herlaad(); await p.fn(o);
    const f = o.A.fouten.filter(x => !/Sync mislukt|offline|Failed to fetch|status of (500|400|403)/i.test(x)); if (f.length) throw new Error('fouten in de console: ' + f.slice(0, 3).join(' | '));
    console.log(`goed    ${p.naam} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
  } catch (e) { mis++; if (o && foto) await plaat(o.A, 'MIS-' + p.naam.slice(0, 20).replace(/\W/g, '_')).catch(() => {}); console.log(`MIS     ${p.naam}\n        ${e.message}` + (o?.A.fouten.length ? `\n        console: ${o.A.fouten.slice(0, 3).join(' | ')}` : '')) }
  if (o) await o.weg();
}
await Promise.all(Array.from({ length: 3 }, async () => { while (rij.length) await doe(rij.shift()) }));
console.log(`\n${mis ? mis + ' proef/proeven mis.' : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
await sluit(); process.exit(mis ? 1 : 0);
