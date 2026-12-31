// Instellingen als lijst (features/instellingen, flags.instellingenLijst) in een echte Chrome: elke pagina erachter, wat er op de server aankomt, en wat er gebeurt als dat mislukt.
// node tools/rooktest/instellingen.mjs <url van een dev-server> [--alleen=<deel van de naam>] [--foto=<map>]     Exit 1 als een proef mislukt.
// Nagebootste Supabase en TMDB met verzonnen films en mensen (nepleden.mjs): er gaat niets naar buiten, en ook geen mail.
import { mkdirSync, writeFileSync } from 'node:fs';
import { LAURA, MENSEN, sessieVan, sleep, startChrome } from './tabbladen-chrome.mjs';
import { klaarzetten } from './breed-schermen.mjs';
import { nepLeden } from './nepleden.mjs';
import { gelijk, klik, op, toets } from './plek.mjs';

const args = process.argv.slice(2), url = args.find(a => !a.startsWith('--')), optie = n => (args.find(a => a.startsWith(`--${n}=`)) || '').slice(n.length + 3), alleen = optie('alleen').toLowerCase(), foto = optie('foto');
if (!url) { console.log('Gebruik: node tools/rooktest/instellingen.mjs http://localhost:5173/'); process.exit(1) }
if (foto) mkdirSync(foto, { recursive: true });
const { opstelling, sluit } = await startChrome(url);
setTimeout(() => { console.log('\nTOTALE TIMEOUT (150 s), gestopt.'); sluit().then(() => process.exit(1)) }, 150e3).unref();

const ECHT = [{ naam: 'vrienden', aan: true }, { naam: 'vriendenDemo', aan: false }];
/** Hoe Laura op de nagebootste server staat. Daan en Mees heeft ze geblokkeerd. */
const nepWereld = () => nepLeden({
  profielen: { [LAURA.id]: { gebruikersnaam: 'laura', weergavenaam: 'Laura', bio: null, openbaar: true, code: 'kx4p7tqm', reviews_gevraagd: false, created_at: '2026-12-31T10:00:00Z' } },
  geblokkeerd: [{ gebruikersnaam: 'daan_kijkt', weergavenaam: 'Daan de Wit' }, { gebruikersnaam: 'mees', weergavenaam: 'Mees' }], mensen: MENSEN, sessieVan
});

async function tot(t, wat, code, moet) { let nu; for (let i = 0; i < 120; i++) { nu = await t.ev(code); if (JSON.stringify(nu) === JSON.stringify(moet)) return; await sleep(50) } gelijk(wat, nu, moet) }
const plaat = async (t, naam) => { if (!foto) return; await sleep(450); const { data } = await t.doe('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${foto}/${naam}.png`, Buffer.from(data, 'base64')) };
/** Wat er in de lijst rechts naast een regel staat (zonder de letters die er nog naartoe onderweg zijn). */
const waarde = id => `return $('#panel [data-instel="${id}"] .irwaarde')?.firstChild.data??null`, TOAST = `return $('#toast').textContent`;
/** Naar Instellingen, zoals een mens: via Profiel en het tandwiel. */
const naarLijst = async t => { await t.ev(`__kb.navigate('tab',{id:'profiel'});await tot(()=>$('#tset'))`); await klik(t, '#tset'); await op(t, '/instellingen', 'settings'); await sleep(500) };
const naarPagina = async (t, id) => { await klik(t, `#panel [data-instel="${id}"]`); await op(t, '/instellingen/' + id, `settings instelling:${id}`); await sleep(450) };
const terug = async t => { await klik(t, '#panel [data-act="back"]'); await op(t, '/instellingen', 'settings'); await sleep(450) };
const keuze = attr => `return [...document.querySelectorAll('#panel [${attr}]')].map(k=>k.getAttribute('aria-checked'))`;

const proeven = [], proef = (naam, fn, { maat = 'telefoon', taal = 'nl', vlaggen = ECHT } = {}) => proeven.push({ naam, fn, maat, taal, vlaggen });

proef('Wie ziet je films: je keuze staat er meteen, gaat naar de server, en staat op de lijst', async ({ A, wereld }) => {
  await naarLijst(A); await tot(A, 'op de lijst', waarde('zichtbaar'), 'Iedereen'); await naarPagina(A, 'zichtbaar'); gelijk('iedereen', await A.ev(keuze('data-openbaar')), ['true', 'false']);
  await A.ev(`click('#panel [data-openbaar="0"]')`); gelijk('meteen', await A.ev(keuze('data-openbaar')), ['false', 'true']); await sleep(400); gelijk('server', wereld.leden.profielen[LAURA.id].openbaar, false);
  await terug(A); gelijk('op de lijst', await A.ev(waarde('zichtbaar')), 'Alleen vrienden');
  // twee keer snel: de laatste telt. En gaat het mis, dan staat het rondje weer waar het hoort
  await naarPagina(A, 'zichtbaar'); wereld.leden.stuk = regel => (regel === 'PATCH profielen' ? [500, { message: 'stuk' }] : null);
  await A.ev(`click('#panel [data-openbaar="1"]')`); await tot(A, 'terug bij wat er was', keuze('data-openbaar'), ['false', 'true']); gelijk('de server houdt wat hij had', wereld.leden.profielen[LAURA.id].openbaar, false);
}, {});

proef('Geblokkeerde mensen: uitklappen, en iemand mag weer', async ({ A, wereld }) => {
  await naarLijst(A); await tot(A, 'profiel is er', waarde('zichtbaar'), 'Iedereen'); await naarPagina(A, 'zichtbaar');
  const rij = `const k=$('#panel [data-act="blokOpen"]');return k&&[k.getAttribute('aria-expanded'),k.querySelector('.irwaarde')?.textContent,[...document.querySelectorAll('#panel .irblok li')].filter(l=>l.offsetHeight).map(l=>l.querySelector('span:not(.av)').firstChild.data+': '+l.lastElementChild.textContent)]`;
  await tot(A, 'dicht', rij, ['false', '2', []]); await A.ev(`click('#panel [data-act="blokOpen"]')`); await tot(A, 'open', rij, ['true', '2', ['Daan de Wit: Deblokkeren', 'Mees: Deblokkeren']]); await plaat(A, 'geblokkeerd');
  await A.ev(`click('#panel [data-vr-deblok="daan_kijkt"]')`); await tot(A, 'mag weer', rij, ['true', '2', ['Daan de Wit: Mag weer', 'Mees: Deblokkeren']]); await tot(A, 'uit de lijst', rij, ['true', '1', ['Mees: Deblokkeren']]);
  gelijk('server', wereld.leden.geblokkeerd.map(p => p.gebruikersnaam), ['mees']); wereld.leden.stuk = regel => (regel === 'POST rpc/deblokkeer' ? [500, { message: 'stuk' }] : null);
  await A.ev(`click('#panel [data-vr-deblok="mees"]');await w(400)`); gelijk('mislukt: Mees blijft geblokkeerd', await A.ev(rij), ['true', '1', ['Mees: Deblokkeren']]); wereld.leden.stuk = null;
  await A.ev(`click('#panel [data-vr-deblok="mees"]')`); await tot(A, 'niemand meer', `return [!!$('#panel [data-act="blokOpen"]'),$('#panel .irij .irwaarde').textContent]`, [false, 'Niemand']);
});

proef('Jouw code: een nieuwe vraagt de app eerst, en hij verandert waar je bij staat', async ({ A, wereld }) => {
  const zien = `return [$('#panel .icode').textContent,$('#panel [data-act="profielCode"]').textContent]`; await naarLijst(A); await tot(A, 'op de lijst', waarde('code'), 'KX4P-7TQM'); await naarPagina(A, 'code'); gelijk('de code', await A.ev(zien), ['KX4P-7TQM', 'Nieuwe code']);
  await A.ev(`click('#panel [data-act="profielCode"]');await w(700)`); gelijk('eerst een vraag', await A.ev(zien), ['KX4P-7TQM', 'Ja, mijn oude code mag weg']); gelijk('nog niets gebeurd', wereld.leden.profielen[LAURA.id].code, 'kx4p7tqm');
  wereld.leden.stuk = regel => (regel === 'POST rpc/nieuwe_code' ? [500, { message: 'stuk' }] : null); await A.ev(`click('#panel [data-act="profielCode"]');await w(700)`); gelijk('mislukt: je oude blijft', await A.ev(zien), ['KX4P-7TQM', 'Nieuwe code']); wereld.leden.stuk = null;
  await A.ev(`click('#panel [data-act="profielCode"]');await w(700);click('#panel [data-act="profielCode"]')`); const toon = () => { const c = wereld.leden.profielen[LAURA.id].code.toUpperCase(); return c.slice(0, 4) + '-' + c.slice(4) };
  await tot(A, 'een nieuwe', `return $('#panel [data-act="profielCode"]').textContent`, 'Nieuwe code'); gelijk('hij staat er', (await A.ev(zien))[0], toon()); if (toon() === 'KX4P-7TQM') throw new Error('de code veranderde niet'); await terug(A); gelijk('ook op de lijst', await A.ev(waarde('code')), toon());
});

proef('Taal, streamingdiensten en Over: meteen te zien op de lijst, en Escape sluit alleen het privacybeleid', async ({ A }) => {
  await naarLijst(A); gelijk('eerst', await A.ev(waarde('diensten')), '1 dienst'); await naarPagina(A, 'diensten');
  await A.ev(`await tot(()=>$('#panel [data-svc]'));const k=$('#panel [data-svc][aria-checked="false"]');k.click();k.click();k.click()`); await terug(A); gelijk('een erbij', await A.ev(waarde('diensten')), '2 diensten'); await naarPagina(A, 'taal'); const n = A.geladen; await A.ev(`click('#panel [data-taal="en"]')`); await A.opnieuw(n); gelijk('in het Engels', await A.ev(`return [document.documentElement.lang,$('#panel h1').textContent]`), ['en', 'Language']); await op(A, '/instellingen/taal', 'settings instelling:taal');
  await terug(A); gelijk('de lijst ook', await A.ev(`return [$('#panel h1').textContent,$('#panel [data-instel="taal"]').textContent]`), ['Settings', 'LanguageEnglish']); await naarPagina(A, 'over');
  gelijk('mail is een link', await A.ev(`return $('#panel a.irij').getAttribute('href')`), 'mailto:hallo@fillem.nl'); await klik(A, '#panel [data-act="poortPrivacy"]'); await A.ev(`await tot(()=>$('.poort-privacy iframe'))`); await sleep(300); await toets(A, 'Escape');
  await tot(A, 'alleen het privacybeleid is dicht', `return [!!$('.poort-privacy iframe'),location.pathname]`, [false, '/instellingen/over']); await A.ev(`await tot(()=>document.activeElement===$('#panel [data-act="poortPrivacy"]'))`);
});

proef('Meldingen: aan en uit, en de lijst zegt of je er krijgt', async ({ A }) => {
  await naarLijst(A); await naarPagina(A, 'meldingen'); const standen = keuze('data-quiz-meld'); gelijk('begin', await A.ev(standen), ['false', 'true']);
  await A.ev(`click('#panel [data-quiz-meld="opgeven"]')`); await tot(A, 'allebei aan', standen, ['true', 'true']); await A.ev(`click('#panel [data-quiz-meld="opgeven"]');await w(300);click('#panel [data-quiz-meld="meedoen"]')`); await tot(A, 'allebei uit', standen, ['false', 'false']);
  await terug(A); gelijk('op de lijst', await A.ev(waarde('meldingen')), 'Uit');
}, { vlaggen: [] });

const ACT = act => `const k=$('#panel [data-act="${act}"]');return k&&(k.querySelector('.irnaam')||k).textContent`, dubbel = async (t, act) => { await klik(t, `#panel [data-act="${act}"]`); await tot(t, 'eerst een vraag', ACT(act), 'Tik nog een keer'); await sleep(700); await klik(t, `#panel [data-act="${act}"]`) };
proef('Je films en gegevens: alles staat op je account, en downloaden zegt hoe ver het is', async ({ A, wereld }) => {
  const stand = `return [$('#panel .irstand b, #panel .irstand .irnaam')?.textContent,$('#panel .irsuitleg')?.textContent]`; await A.ev(`navigator.canShare=()=>false`); await naarLijst(A); const films = await A.ev(waarde('films')); if (!/^\d+ films$/.test(films)) throw new Error('op de lijst staat: ' + films);
  await naarPagina(A, 'films'); await tot(A, 'veilig', `return $('#panel .irstand').textContent.includes('veilig op je account')`, true); if (!(await A.ev(`return $('#panel .irstand').textContent`)).includes(films)) throw new Error('de telling is anders dan op de lijst: ' + await A.ev(stand));
  gelijk('rust', await A.ev(ACT('mijnGegevens')), 'Mijn gegevens downloaden'); await A.ev(`window.__zag=[];new MutationObserver(()=>{const n=$('#panel [data-act="mijnGegevens"] .irnaam')?.firstChild.data;if(n&&n!==__zag.at(-1))__zag.push(n)}).observe($('#panel'),{childList:true,subtree:true,characterData:true})`);
  await klik(A, '#panel [data-act="mijnGegevens"]'); await tot(A, 'en weer rust', `return __zag`, ['Gegevens ophalen…', 'Bewaard', 'Mijn gegevens downloaden']);
  // er wacht iets omdat er geen internet is, en dan komt dat terug terwijl je kijkt
  const ring = `const s=$('#panel .irstand');return [s.querySelector('.bw-ring').classList.contains('af'),s.querySelector('p').textContent.replace(/^\\d+ wijziging(en)? staa[nt]/,'… staat')]`; A.geenNet = true; await A.ev(`const d=store.films.all()[0];await store.films.put({...d,rating:42});(await import('/src/core/sheets.js')).keepTop()`);
  await tot(A, 'er wacht iets', ring, [false, '… staat nog niet op je account']); await plaat(A, 'wacht'); A.geenNet = false; await A.ev(`store.syncNu()`); await tot(A, 'en nu niet meer (haar naam wacht nog op de server)', ring, [true, 'Je films staan veilig op je account']);
});

proef('Opnieuw beginnen: het venster vertelt wat weggaat, en je naam en je account blijven', async ({ A, wereld }) => {
  await A.ev(`await store.prefs.set('profielnaam','Laura de Wit')`); await naarLijst(A); await naarPagina(A, 'films'); await klik(A, '#panel [data-act="opnieuwBeginnen"]'); await op(A, '/instellingen/films', 'settings instelling:films opnieuwBeginnen'); await tot(A, 'de vraag', `return $('#panel h3').textContent`, 'Opnieuw beginnen?'); await plaat(A, 'opnieuw');
  const n = await A.ev(`return store.films.all().filter(d=>d.logs.length).length`); gelijk('wat weggaat', await A.ev(`return $('#panel .bvlijst.weg li').textContent`), `${n} films, met je sterren en je dagboek`); gelijk('wat blijft', await A.ev(`return $('#panel .bvlijst.blijft li').textContent`), 'Je account, je naam en je vrienden');
  await klik(A, '#panel [data-act="back"]'); await op(A, '/instellingen/films', 'settings instelling:films'); gelijk('toch niet: alles is er nog', await A.ev(`return store.films.all().filter(d=>d.logs.length).length`), n); await sleep(400);
  await klik(A, '#panel [data-act="opnieuwBeginnen"]'); await sleep(500); await dubbel(A, 'wipe'); await op(A, '/instellingen/films', 'settings instelling:films'); await tot(A, 'melding', TOAST, 'Alles gewist'); gelijk('leeg', await A.ev(`return [store.films.all().length,store.lists.all().length,store.prefs.get('profielnaam','')]`), [0, 0, 'Laura de Wit']);
  gelijk('op de server', wereld.servers[LAURA.id].tabellen.films.size, 0); await tot(A, 'nog steeds ingelogd, en het staat veilig', `return $('#panel .irstand').textContent.includes('Er staat nog niets in.')`, true); await terug(A); gelijk('op de lijst', await A.ev(waarde('films')), '0 films');
});

proef('Opnieuw beginnen zonder internet: er gaat niets weg, en dat staat er', async ({ A }) => {
  await naarLijst(A); await naarPagina(A, 'films'); const n = await A.ev(`return store.films.all().length`); await klik(A, '#panel [data-act="opnieuwBeginnen"]'); await sleep(500); A.geenNet = true; await dubbel(A, 'wipe'); await tot(A, 'de knop kan weer', ACT('wipe'), 'Alles wissen');
  gelijk('niets weg', await A.ev(`return store.films.all().length`), n); if (!/niet gelukt|niets gewist/i.test(await A.ev(TOAST))) throw new Error('melding: ' + await A.ev(TOAST)); A.geenNet = false;
});

proef('Account verwijderen: op zijn eigen pagina, met een eigen venster', async ({ A, wereld }) => {
  await naarLijst(A); gelijk('je adres', await A.ev(waarde('account')), LAURA.email); await naarPagina(A, 'account'); gelijk('geen opnieuw beginnen hier', await A.ev(`return !!$('#panel [data-act="opnieuwBeginnen"]')`), false);
  await klik(A, '#panel [data-act="accountWeg"]'); await op(A, '/instellingen/account', 'settings instelling:account accountWeg'); await tot(A, 'de vraag', `return $('#panel h3').textContent`, 'Account verwijderen?'); await plaat(A, 'verwijderen'); const n = A.geladen; await dubbel(A, 'accountVerwijderen'); await A.opnieuw(n); await tot(A, 'de poort', `return !$('#poort').hidden&&!!$('#p-melding')&&!$('#p-melding').hidden`, true);
  if (!wereld.gevraagd.includes('POST /functions/v1/account-verwijderen')) throw new Error('de server heeft niets gehoord');
});

/* --- Je wachtwoord en je e-mailadres veranderen --- */
/** Wat er in het venster staat: de rondjes die een vinkje zijn, de fout, en wat de knop zegt (zonder letters die nog onderweg zijn). */
const VENSTER = `const f=$('#wz');return f&&[[...f.querySelectorAll('.bw-ring')].map(r=>r.classList.contains('af')),f.querySelector('.ivfout').hidden?'':f.querySelector('.ivfout').textContent,f.querySelector('.dwoord').firstChild.data]`;
const typ = (veld, tekst) => `const v=$('#wz-${veld}');v.focus();v.value=${JSON.stringify(tekst)};v.dispatchEvent(new Event('input',{bubbles:true}))`, laura = wereld => wereld.leden.mensen.find(m => m.id === LAURA.id), GEEN = 'Dat is niet je wachtwoord van nu.';
proef('Wachtwoord veranderen: een fout wachtwoord zegt hij, en daarna is het gelukt zonder dat je uitgelogd raakt', async ({ A, wereld }) => {
  await naarLijst(A); await naarPagina(A, 'account'); await klik(A, '#panel [data-act="wachtwoordAnders"]'); await op(A, '/instellingen/account', 'settings instelling:account wachtwoordAnders'); await sleep(500); await plaat(A, 'wachtwoord-leeg');
  gelijk('leeg', await A.ev(VENSTER), [[false, false], '', 'Opslaan']); await klik(A, '#wz .doe'); gelijk('eerst je oude', await A.ev(VENSTER), [[false, false], 'Vul je wachtwoord in.', 'Opslaan']); gelijk('daar sta je', await A.ev(`return document.activeElement.id`), 'wz-nu');
  await A.ev(typ('nu', 'verkeerd1')); await A.ev(typ('nieuw', 'film')); gelijk('nog niet goed', await A.ev(VENSTER), [[true, false], '', 'Opslaan']); await A.doe('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); gelijk('met Enter', (await A.ev(VENSTER))[1], 'Kies een wachtwoord van minstens 8 tekens, met letters en cijfers.');
  await A.ev(typ('nieuw', 'popcorn2027')); gelijk('twee vinkjes', await A.ev(VENSTER), [[true, true], '', 'Opslaan']); await plaat(A, 'wachtwoord-vol'); await klik(A, '#wz .doe'); await tot(A, 'fout wachtwoord', `const [r,f,k]=(()=>{${VENSTER}})();return [r,f.slice(0,33),k]`, [[false, true], GEEN, 'Opslaan']); await plaat(A, 'wachtwoord-fout');
  gelijk('er veranderde niets', laura(wereld).wachtwoord, 'geheim123'); await A.ev(typ('nu', 'geheim123')); await klik(A, '#wz .doe'); await op(A, '/instellingen/account', 'settings instelling:account'); gelijk('op de server', laura(wereld).wachtwoord, 'popcorn2027');
  gelijk('nog ingelogd', await A.ev(`return $('#poort').hidden`), true); const n = A.geladen; await A.ev(`location.reload()`); await A.opnieuw(n); await A.ev(`await tot(()=>$('#tset')||!$('#poort').hidden)`); gelijk('ook na opnieuw openen', await A.ev(`return $('#poort').hidden`), true);
  gelijk('geen wachtwoord op het toestel', await A.ev(`return Object.entries({...localStorage,...sessionStorage}).filter(([,v])=>/popcorn2027|geheim123/.test(v)).map(([k,v])=>k+': '+v.slice(Math.max(0,v.search(/popcorn2027|geheim123/)-40)).slice(0,80))`), []);
});

proef('Wachtwoord veranderen zonder internet, en je sluit het venster terwijl het loopt', async ({ A, wereld }) => {
  await naarLijst(A); await naarPagina(A, 'account'); await klik(A, '#panel [data-act="wachtwoordAnders"]'); await sleep(500); await A.ev(typ('nu', 'geheim123')); await A.ev(typ('nieuw', 'popcorn2027')); A.geenNet = true; await klik(A, '#wz .doe');
  await tot(A, 'dat zegt hij', `const v=(()=>{${VENSTER}})();return [v[2],/internet|server/.test(v[1])]`, ['Opslaan', true]); gelijk('niets veranderd', laura(wereld).wachtwoord, 'geheim123'); A.geenNet = false;
  await A.ev(`const {back}=await import('/src/core/sheets.js');$('#wz .doe').click();back()`); await tot(A, 'je hoort het toch', TOAST, 'Je wachtwoord is veranderd.'); gelijk('op de server', laura(wereld).wachtwoord, 'popcorn2027');
});

proef('Ander e-mailadres: een code naar het nieuwe adres, en pas daarna verandert het', async ({ A, wereld }) => {
  await naarLijst(A); await naarPagina(A, 'account'); await klik(A, '#panel [data-act="adresAnders"]'); await op(A, '/instellingen/account', 'settings instelling:account adresAnders'); await sleep(500); await plaat(A, 'adres');
  await A.ev(typ('email', LAURA.email)); await A.ev(typ('nu', 'geheim123')); await klik(A, '#wz .doe'); gelijk('dat is hij al', await A.ev(VENSTER), [[false, true], 'Dit is al je e-mailadres.', 'Stuur de code']);
  await A.ev(typ('email', 'Laura.Nieuw@Test.invalid')); await klik(A, '#wz .doe'); await op(A, '/instellingen/account', 'settings instelling:account adresAnders adresCode'); gelijk('de mail', wereld.leden.mails.at(-1), { soort: 'email_change', naar: 'laura.nieuw@test.invalid' }); await sleep(500); await plaat(A, 'adres-code');
  const vakjes = `return [...document.querySelectorAll('.cvakjes i')].map(i=>i.textContent).join('')`; await A.ev(typ('code', '0000 0000')); gelijk('geplakt met een spatie', await A.ev(vakjes), '00000000'); await tot(A, 'verkeerde code', `return $('#wz .ivfout').textContent`, 'Die code klopt niet of is verlopen. Vraag een nieuwe aan.'); gelijk('je oude adres werkt nog', laura(wereld).email, LAURA.email);
  await klik(A, '#wz [data-act="adresOpnieuw"]'); await tot(A, 'nog een mail', `return $('#wz [data-act="adresOpnieuw"] span').firstChild.data`, 'Opnieuw gestuurd'); gelijk('twee mails', wereld.leden.mails.length, 2);
  await A.ev(typ('code', '1234567')); gelijk('nog een te gaan', await A.ev(vakjes), '1234567'); await A.ev(typ('code', '12345678')); await op(A, '/instellingen/account', 'settings instelling:account'); await tot(A, 'op de pagina', `return $('#panel [data-act="adresAnders"]').textContent.includes('laura.nieuw@test.invalid')`, true); gelijk('op de server', laura(wereld).email, 'laura.nieuw@test.invalid');
}, { vlaggen: [...ECHT, { naam: 'adresWijzigen', aan: true }] });

/** Wat niet te raken is (lager dan 44), wat er buiten het scherm of buiten zijn regel valt, en wat er twee keer hetzelfde heet. */
const NET = `const p=$('#panel'),mis=[],kop=$('#panel .kopbalk').getBoundingClientRect().top-p.getBoundingClientRect().top;if(p.scrollTop||Math.abs(kop)>.5)mis.push('begint niet bovenaan: '+p.scrollTop+' '+kop);for(const k of p.querySelectorAll('button,a,[role="switch"]')){const r=k.getBoundingClientRect();if(!r.width)continue;const n=(k.getAttribute('aria-label')||k.textContent).trim().slice(0,30);if(!n)mis.push('geen naam');if(r.height<43.5)mis.push(n+': '+Math.round(r.height)+' hoog');
  if(r.left<-.5||r.right>innerWidth+.5)mis.push(n+': buiten beeld');for(const x of k.querySelectorAll('.irnaam,.irwaarde,small')){const q=x.getBoundingClientRect();if(q.right>r.right+.5||(x.scrollWidth>x.clientWidth+1&&!x.matches('.irwaarde')))mis.push(n+': tekst past niet')}const nm=k.querySelector('.irnaam')?.firstChild;if(nm?.data){const m=nm.data.split(' ').sort((a,b)=>b.length-a.length)[0],b=document.createRange(),i=nm.data.indexOf(m);b.setStart(nm,i);b.setEnd(nm,i+m.length);if(b.getClientRects().length>1)mis.push(n+': een woord breekt af')}}if(p.scrollWidth>p.clientWidth+1)mis.push('schuift opzij');return mis`;
/** De drie vensters op Account: niets valt eruit, alles is te raken, en de knop staat in beeld (of je kunt erheen rollen). */
async function wijzigVensters(A, naam) {
  for (const desc of [{ k: 'wachtwoordAnders' }, { k: 'adresAnders' }, { k: 'adresCode', adres: 'een.heel.lang.adres.van.iemand@voorbeeld-met-een-lange-naam.nl', fout: 'code' }]) {
    await A.ev(`const {show}=await import('/src/core/sheets.js');show(${JSON.stringify({ ...desc, over: true })});await w(500)`); await plaat(A, `${desc.k}-${naam}`);
    gelijk(desc.k, await A.ev(`const f=$('#wz'),p=$('#panel'),b=f.getBoundingClientRect(),mis=[];if(p.scrollWidth>p.clientWidth+1)mis.push('schuift opzij');for(const k of f.querySelectorAll('button,.ivak,.cvak')){const r=k.getBoundingClientRect(),n=(k.textContent||k.className).trim();if(r.height<43.5)mis.push(n+': '+r.height+' hoog');if(r.left<b.left-.5||r.right>b.right+.5||k.scrollWidth>k.clientWidth+1)mis.push(n+': past niet')}
      for(const x of f.querySelectorAll('h3,p,label'))if(x.scrollWidth>x.clientWidth+1)mis.push('tekst past niet: '+x.textContent);const r=p.getBoundingClientRect();if(r.top<-.5||r.bottom>innerHeight+.5||r.left<-.5||r.right>innerWidth+.5)mis.push('venster buiten beeld '+[r.top,r.bottom,r.left,r.right]);return mis`), []);
    await A.ev(`const {back}=await import('/src/core/sheets.js');back();await w(500)`);
  }
}
for (const [maat, taal, letters] of [['smal', 'nl', 100], ['smal', 'en', 130], ['laptop', 'nl', 100]]) proef(`Alles past en is te raken: ${maat}, ${taal}${letters > 100 ? ', grote letters' : ''}`, async ({ A }) => {
  if (maat === 'smal') await A.doe('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 2, mobile: true }); if (letters > 100) await A.ev(`document.documentElement.style.fontSize='${letters}%'`);
  await naarLijst(A); await A.ev(`await tot(()=>$('#panel [data-instel="zichtbaar"]'))`); gelijk('de lijst', await A.ev(NET), []); await plaat(A, `lijst-${maat}-${taal}`);
  for (const id of ['zichtbaar', 'diensten', 'taal', 'code', 'films', 'account', 'over', 'beheer']) { await naarPagina(A, id); if (id === 'zichtbaar') await A.ev(`await tot(()=>$('#panel [data-act="blokOpen"]'));click('#panel [data-act="blokOpen"]');await w(500)`); gelijk(id, await A.ev(NET), []); await plaat(A, `${id}-${maat}-${taal}`); if (id === 'account') await wijzigVensters(A, `${maat}-${taal}`); await terug(A) }
}, { maat: maat === 'smal' ? 'telefoon' : maat, taal });

const rij = proeven.filter(p => p.naam.toLowerCase().includes(alleen)), t0 = Date.now(); let mis = 0;
async function doe(p) {
  let o = null; const begin = Date.now();
  try {
    o = await opstelling({ een: true, account: true, films: true, vlaggen: p.vlaggen, leden: nepWereld() }); await klaarzetten(o, p.maat, p.taal, 'Laura'); await p.fn(o);
    const f = o.A.fouten.filter(x => !/Sync mislukt|offline|Failed to fetch|status of 500/i.test(x)); if (f.length) throw new Error('fouten in de console: ' + f.slice(0, 3).join(' | '));
    console.log(`goed    ${p.naam} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
  } catch (e) { mis++; if (o && foto) await plaat(o.A, 'MIS-' + p.naam.slice(0, 20).replace(/\W/g, '_')).catch(() => {}); console.log(`MIS     ${p.naam}\n        ${e.message}` + (o?.A.fouten.length ? `\n        console: ${o.A.fouten.slice(0, 3).join(' | ')}` : '')) }
  if (o) await o.weg();
}
await Promise.all(Array.from({ length: 3 }, async () => { while (rij.length) await doe(rij.shift()) }));
console.log(`\n${mis ? mis + ' proef/proeven mis.' : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
await sluit(); process.exit(mis ? 1 : 0);
