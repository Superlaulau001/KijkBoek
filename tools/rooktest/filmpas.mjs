// Je filmpas (flags.filmpas) in een echte Chrome: een account maken in drie stappen, de code uit je mail, en alles wat onderweg mis kan gaan.
// node tools/rooktest/filmpas.mjs <url van een dev-server> [--alleen=<deel van de naam>] [--foto=<map>]     Exit 1 als een proef mislukt.
// Nagebootste Supabase en TMDB met verzonnen films en mensen (nepleden.mjs): er gaat niets naar buiten, en ook geen mail.
import { mkdirSync, writeFileSync } from 'node:fs';
import { SAM, sessieVan, sleep, startChrome, NAAR_INLOGGEN } from './tabbladen-chrome.mjs';
import { zetMaat } from './breed-schermen.mjs';
import { CODE, nepLeden } from './nepleden.mjs';
import { NOOR, TYPEN, naarStap } from './pasmaken.mjs';
import { gelijk, klik, op, toets } from './plek.mjs';

const args = process.argv.slice(2), url = args.find(a => !a.startsWith('--')), optie = n => (args.find(a => a.startsWith(`--${n}=`)) || '').slice(n.length + 3), alleen = optie('alleen').toLowerCase(), foto = optie('foto');
if (!url) { console.log('Gebruik: node tools/rooktest/filmpas.mjs http://localhost:5173/'); process.exit(1) }
if (foto) mkdirSync(foto, { recursive: true });
const { opstelling, sluit } = await startChrome(url);
setTimeout(() => { console.log('\nTOTALE TIMEOUT (150 s), gestopt.'); sluit().then(() => process.exit(1)) }, 150e3).unref();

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
  await enter(A); await tot(A, 'stap 2', VRAAG, 'Wanneer ben je geboren?'); gelijk('de cursor staat klaar', await A.ev(FOCUS), 'p-dag'); await letters(A, '14031998'); await tot(A, 'springt zelf door', `return ['dag','maand','jaar'].map(k=>$('#p-'+k).value)`, ['14', '03', '1998']);
  await klik(A, '[data-wieziet="vrienden"]'); await tot(A, 'een slotje op de pas', PAS, ['Noor Visser', '@noorvisser', 'var(--pas-4)', true]); await A.ev(`$('#p-jaar').focus()`); await enter(A); await tot(A, 'stap 3', VRAAG, 'Hoe log je in?');
  await letters(A, 'Noor@Voorbeeld.example'); await toets(A, 'Tab'); await letters(A, 'film1234'); gelijk('nog niets verstuurd', leden.log, []); await enter(A); await tot(A, 'de code', VRAAG, 'Check je mail'); gelijk('je ziet waar hij heen ging', await A.ev(`return $('#poort .pmin > .pmuitleg').textContent`), 'We stuurden een code naar noor@voorbeeld.example.');
  const opslag = await A.ev(OPSLAG); if (/film1234|1998/.test(opslag)) throw new Error('je wachtwoord of je geboortedatum staat op het toestel: ' + opslag);
  await letters(A, CODE); await A.ev(BINNEN); gelijk('de pas op de server', (({ gebruikersnaam, weergavenaam, openbaar }) => [gebruikersnaam, weergavenaam, openbaar])(leden.profielen[SAM.id]), ['noorvisser', 'Noor Visser', false]);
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
  await A.ev(naarStap('binnen')); gelijk('bewegingen', await A.ev(`return window.__beweegt`), []); gelijk('de pas', leden.profielen[SAM.id].gebruikersnaam, 'noorvisser');
});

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
