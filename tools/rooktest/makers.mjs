// Zelf makers op Ontdek zetten (features/makers, flags.makersBeheer) in een echte Chrome, met echte fotobestanden en een nagebootste server.
// node tools/rooktest/makers.mjs <url van een dev-server> [--alleen=<deel van de naam>] [--foto=<map>] [--deel=1/2]     Exit 1 als een proef mislukt. --foto zet elk
// scherm op de foto. --deel: alleen dat deel van de proeven, om twee delen naast elkaar te draaien. Er gaat niets naar Supabase. De makers zijn verzonnen.
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { startChrome, sleep } from './tabbladen-chrome.mjs';
import { zetMaat } from './breed-schermen.mjs';
import { nepMakers } from '../../test/hulp/nepmakers.js';

const args = process.argv.slice(2), url = args.find(a => !a.startsWith('--')), optie = n => (args.find(a => a.startsWith(`--${n}=`)) || '').slice(n.length + 3), alleen = optie('alleen').toLowerCase(), foto = optie('foto');
if (!url) { console.log('Gebruik: node tools/rooktest/makers.mjs http://localhost:5173/'); process.exit(1) }
if (foto) mkdirSync(foto, { recursive: true });
const { opstelling, sluit } = await startChrome(url), map = mkdtempSync(tmpdir() + '/fillem-makers-');
setTimeout(() => { console.log('\nTOTALE TIMEOUT (150 s), gestopt.'); sluit().then(() => process.exit(1)) }, 150e3).unref();

const gelijk = (wat, echt, moet) => { if (JSON.stringify(echt) !== JSON.stringify(moet)) throw new Error(`${wat}: ${JSON.stringify(echt)}, verwacht ${JSON.stringify(moet)}`) };
async function tot(t, wat, code, moet) { let nu; for (let i = 0; i < 120; i++) { nu = await t.ev(code); if (JSON.stringify(nu) === JSON.stringify(moet)) return; await sleep(50) } gelijk(wat, nu, moet) }
const VENSTER = `return (await import('/src/core/sheets.js')).stapel().map(d=>d.k).join()`, TOAST = `return $('#toast').textContent`, FOUT = `return $('#panel .poort-fout:not([hidden])')?.textContent||''`;
const vul = (t, velden) => t.ev(Object.entries(velden).map(([k, v]) => `{const e=document.querySelector('[name="${k}"]');e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input',{bubbles:true}))}`).join(';'));
const vink = t => t.ev(`click('#mkr-toestemming');await w(60)`);
const plaat = async (t, naam) => { if (!foto) return; const { data } = await t.doe('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${foto}/${naam}.png`, Buffer.from(data, 'base64')) };
/** Een bestand kiezen, zoals iemand dat in de fotolijst van zijn telefoon doet. */
async function kies(t, soort, bestand) {
  const { result } = await t.doe('Runtime.evaluate', { expression: `document.querySelector('[data-mkr-foto="${soort}"]')` }); if (!result.objectId) throw new Error('geen vak voor ' + soort);
  await t.doe('DOM.setFileInputFiles', { files: [bestand], objectId: result.objectId });
}
/** Een foto van b × h zoals een iPhone hem bewaart: liggend opgeslagen, met in het bestand 'draai mij rechtop' (EXIF 6) en waar hij is gemaakt. Het gezicht is een rood vlak rond (gx, gy). */
async function maakFoto(t, naam, { b, h, gx, gy, r, gedraaid }) {
  const b64 = await t.ev(`const c=document.createElement('canvas'),x=c.getContext('2d');[c.width,c.height]=${gedraaid ? `[${h},${b}]` : `[${b},${h}]`};${gedraaid ? `x.translate(0,${b});x.rotate(-Math.PI/2);` : ''}
    x.fillStyle='rgb(40,90,160)';x.fillRect(0,0,${b},${h});x.fillStyle='rgb(220,30,30)';x.fillRect(${gx - r},${gy - r},${2 * r},${2 * r});return c.toDataURL('image/jpeg',.9).split(',')[1]`);
  let bytes = Buffer.from(b64, 'base64');
  if (gedraaid) bytes = Buffer.concat([bytes.subarray(0, 2), Buffer.from('ffe1002245786966000049492a000800000001001201030001000000060000000000000000', 'hex'), Buffer.from('fffe000e', 'hex'), Buffer.from('Geheime plek'), bytes.subarray(2)]);
  const pad = `${map}/${naam}-${Math.random().toString(36).slice(2)}.jpg`; writeFileSync(pad, bytes); return pad;
}
/** Wat er in het werkstuk zit: maat, soort en de kleur in het midden. */
const BEELDEN = `const m=(await import('/src/core/sheets.js')).topS().m,uit={};for(const [k,b] of Object.entries(m.beelden)){const i=new Image();i.src=b.url;await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const x=c.getContext('2d');x.drawImage(i,0,0);
  const [r,,bl]=x.getImageData(c.width/2,c.height/2,1,1).data;const ruw=new TextDecoder('latin1').decode(await b.blob.arrayBuffer());uit[k]=[c.width,c.height,b.blob.type,b.blob.size<2097152,r>bl?'gezicht':'achtergrond',/Geheime plek/.test(ruw)]}return uit`;
const open = async t => { await t.ev(`await sheet({k:'instelling',id:'beheer'});await tot(()=>$('[data-act="mkrOpen"]'));click('[data-act="mkrOpen"]')`); await tot(t, 'de lijst', `return !!$('[data-act="mkrNieuw"]')`, true) };
const GOED = { voornaam: 'Yara', achternaam: 'Boumans', citaat_nl: 'Ik mocht de snackbar lenen tot vijf uur.', 'film.minuten': '14', 'film.titel': 'Frituur' };
/** Een hele maker invullen, tot en met het scherm 'Bekijken'. */
async function invullen(t, velden = GOED) {
  await t.ev(`click('[data-act="mkrNieuw"]');await tot(()=>$('#mkr-toestemming'))`); await vink(t);
  await kies(t, 'foto', await maakFoto(t, 'maker', { b: 1500, h: 2000, gx: 750, gy: 700, r: 300 })); await tot(t, 'het kader', `return !!$('.mkrkader')`, true); await t.ev(`click('[data-act="mkrGoed"]')`); await tot(t, 'terug in het formulier', `return !!$('.mkrvak.staand img')`, true);
  await kies(t, 'beeld', await maakFoto(t, 'film', { b: 1920, h: 800, gx: 960, gy: 400, r: 100 })); await tot(t, 'het filmbeeld', `return !!$('.mkrvak.liggend img')`, true);
  await vul(t, velden); await t.ev(`click('[data-act="mkrBekijk"]')`); await tot(t, 'bekijken', `return !!$('#panel .fotonaam')`, true);
}
/** Al makers op de server. n: hoeveel; allemaal op Ontdek, de eerste is maker van deze week. */
function metMakers(n) {
  const s = nepMakers(), d = new Date(), ma = new Date(d - ((d.getDay() + 6) % 7) * 864e5), dag = `${ma.getFullYear()}-${String(ma.getMonth() + 1).padStart(2, '0')}-${String(ma.getDate()).padStart(2, '0')}`;
  [['Bo', 'Tan', 'Opa belt de zee'], ['Selma', 'Karaca', 'Kassa zes'], ['Ravi', 'Kanhai', 'Derde verdieping'], ['Noud', 'van der Meulen', 'Vloed']].slice(0, n).forEach(([voornaam, achternaam, titel], i) => {
    const id = `00000000-0000-4000-8000-00000000010${i}`, vast = { toestemming_op: '2026-12-01', gepubliceerd: true, created_at: `2026-12-0${i + 1}T10:00:00Z` };
    s.t.makers.push({ id, voornaam, achternaam, citaat_nl: 'Een zin.', foto: `makers/${i}.webp`, foto_klein: `makers/${i}k.webp`, ...vast }); s.t.makers_items.push({ id: id.replace('01', '02'), maker_id: id, titel, minuten: 12, beeld: `films/${i}.webp`, ...vast });
  });
  if (n) s.t.maker_weken.push({ maandag: dag, maker_id: s.t.makers[0].id }); return s;
}

const proeven = [], proef = (naam, fn, { op = 'telefoon', makers = nepMakers(), taal = 'nl', vlaggen = [] } = {}) => proeven.push({ naam, fn, op, makers, taal, vlaggen });
const vlag = (naam, aan = true) => ({ naam, aan, waarde: null });

proef('Wie geen beheerder is, ziet het blok niet; en met de vlag uit vraagt de app er niet eens naar', async ({ A, wereld }) => {
  await A.ev(`await sheet({k:'instelling',id:'beheer'});await w(700)`); gelijk('geen beheerder', await A.ev(`return !!$('[data-act="mkrOpen"]')`), false); wereld.makers.beheerder = true;
  await A.ev(`(await import('/src/flags.js')).flags.makersBeheer=false;(await import('/src/features/beheer/logic.js')).vergeetBeheer();(await import('/src/core/sheets.js')).keepTop();await w(500)`);
  gelijk('vlag uit', await A.ev(`return [!!$('[data-act="mkrOpen"]'),!!$('[data-act="beheerOpen"]')]`), [false, false]); gelijk('één keer gevraagd', wereld.gevraagd.filter(x => x.includes('ben_ik_beheerder')).length, 1);
}, { makers: nepMakers({ beheerder: false }) });

proef('De hele weg: vinkje, foto, gezicht, film, bekijken en op Ontdek zetten', async ({ A, wereld }) => {
  const s = wereld.makers; await open(A); await plaat(A, 'lijst-leeg'); await A.ev(`click('[data-act="mkrNieuw"]');await w(500)`); await plaat(A, 'formulier-leeg');
  gelijk('zonder toestemming geen bestandsvak', await A.ev(`return document.querySelectorAll('#panel input[type=file]').length`), 0); await A.ev(`click('.mkrvak.staand')`); gelijk('dat staat er dan', await A.ev(FOUT), 'Zet eerst het vinkje bij de toestemming.');
  await vink(A); gelijk('de melding is weg', await A.ev(FOUT), '');
  // een foto van een iPhone: liggend opgeslagen, met het gezicht rechtsboven
  await kies(A, 'foto', await maakFoto(A, 'iphone', { b: 2400, h: 3200, gx: 1900, gy: 700, r: 260, gedraaid: true })); await tot(A, 'het kader', `return !!$('.mkrkader')`, true); await sleep(500); await plaat(A, 'gezicht');
  gelijk('de foto staat rechtop', await A.ev(`const i=$('.mkrsnij img');return [i.naturalWidth,i.naturalHeight]`), [2400, 3200]);
  const vinger = (type, px, py) => A.doe('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: px, y: py }] });
  await vinger('touchStart', 195, 200); for (let i = 1; i <= 8; i++) await vinger('touchMove', 195, 200 + 30 * i); await vinger('touchEnd'); await sleep(500); gelijk('omlaag slepen veegt het scherm niet weg', (await A.ev(VENSTER)).split(',').pop(), 'makerGezicht');
  await A.ev(`const e=$('#mkr-grootte');e.value='.35';e.dispatchEvent(new Event('input',{bubbles:true}))`);
  const [x, y, dx, dy] = await A.ev(`const f=$('.mkrsnij').getBoundingClientRect(),k=$('.mkrkader').getBoundingClientRect(),x=k.left+k.width/2,y=k.top+k.height/2;return [x,y,f.left+f.width*1900/2400-x,f.top+f.height*700/3200-y]`);
  await vinger('touchStart', x, y); for (let i = 1; i <= 8; i++) await vinger('touchMove', x + dx * i / 8, y + dy * i / 8); await vinger('touchEnd'); await sleep(100); await plaat(A, 'gezicht-geschoven');
  await A.ev(`click('[data-act="mkrGoed"]')`); await tot(A, 'terug', `return !!$('.mkrvak.staand img')`, true);
  await kies(A, 'beeld', await maakFoto(A, 'film', { b: 1920, h: 800, gx: 960, gy: 400, r: 100 })); await tot(A, 'het filmbeeld', `return !!$('.mkrvak.liggend img')`, true);
  const b = await A.ev(BEELDEN); gelijk('de plaatjes', [[...b.foto.slice(0, 4), b.foto[5]], b.foto_klein, b.beeld], [[1305, 1740, 'image/webp', true, false], [360, 459, 'image/webp', true, 'gezicht', false], [1200, 675, 'image/webp', true, 'gezicht', false]]); gelijk('nog niets opgestuurd', Object.keys(s.bak).length, 0);
  await A.ev(`$('#mkr-voornaam').focus()`); const langs = []; for (let i = 0; i < 5; i++) { langs.push(await A.ev(`return document.activeElement.name||''`)); for (const type of ['keyDown', 'keyUp']) await A.doe('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, ...(type === 'keyDown' ? { text: '\r' } : {}) }) }
  gelijk('Enter gaat langs alle velden', [...langs, await A.ev(`return [document.activeElement.name||'',$('#mkr-citaat_nl').value]`)], ['voornaam', 'achternaam', 'citaat_nl', 'film.titel', 'film.minuten', ['', '']]);
  await A.ev(`click('[data-act="mkrBekijk"]')`); gelijk('wat er nog mist', await A.ev(FOUT), 'Nog nodig: de voornaam, de achternaam, wat de maker zegt, de minuten en de titel.');
  await vul(A, GOED); gelijk('bij het typen gaat de melding weg', await A.ev(FOUT), ''); await A.ev(`click('[data-act="mkrMeer"]');await w(100)`); await vul(A, { leeftijd: '15', link: 'yaraboumans.nl', 'vragen.0.vraag_nl': 'Waarom een snackbar?' });
  for (const [veld, goed, melding] of [['leeftijd', '23', 'De leeftijd moet 16'], ['vragen.0.antwoord_nl', 'Daar brandt altijd licht.', 'Bij elke vraag hoort']]) { await A.ev(`click('[data-act="mkrBekijk"]')`); if (!(await A.ev(FOUT)).startsWith(melding)) throw new Error('melding: ' + await A.ev(FOUT)); await vul(A, { [veld]: goed }) }
  await plaat(A, 'formulier-vol'); await A.ev(`click('[data-act="mkrBekijk"]')`); await tot(A, 'bekijken', `return $('#panel .fotonaam')?.textContent`, 'Yara Boumans'); await sleep(500); await plaat(A, 'bekijken');
  gelijk('de eerste vrije week staat klaar', await A.ev(`return $('#mkr-week').selectedOptions[0].textContent`), 'deze week'); await A.ev(`click('[data-act="mkrPlaats"]')`); await tot(A, 'terug in de lijst', VENSTER, 'instelling,makers'); gelijk('melding', await A.ev(TOAST), 'Yara Boumans staat op Ontdek');
  gelijk('iedereen ziet hem', s.zichtbaar(), ['Yara']); const m = s.t.makers[0]; gelijk('wat er bewaard is', [m.leeftijd, m.link, m.woonplaats, s.t.maker_vragen.length, s.t.maker_weken.length, Object.keys(s.bak).length], [23, 'https://yaraboumans.nl', null, 1, 1, 3]);
  await tot(A, 'in de lijst', `return [$('.mkrweek b')?.textContent,$('[data-mkr-maker] .zacht')?.textContent]`, ['Yara Boumans', 'Frituur, op Ontdek']); await plaat(A, 'lijst-een');
});

proef('Valt het internet halverwege weg, dan blijft alles staan, en nog eens proberen geeft niets dubbel', async ({ A, wereld }) => {
  const s = wereld.makers; await open(A); await invullen(A); s.stuk = r => (r.startsWith('PATCH makers ') ? 'na' : r.startsWith('POST makers_items') ? 'voor' : null);
  await A.ev(`click('[data-act="mkrPlaats"]')`); await tot(A, 'de melding', FOUT, 'De server reageert niet. Wat je invulde staat er nog. Probeer het zo opnieuw.'); gelijk('niemand ziet iets', s.zichtbaar(), []);
  s.stuk = r => (r.startsWith('PATCH makers') ? 'na' : null); await A.ev(`click('[data-act="mkrPlaats"]')`); await sleep(500); await tot(A, 'weer een melding', `return !!$('#panel .poort-fout:not([hidden])')`, true);
  s.stuk = null; await A.ev(`click('[data-act="mkrPlaats"]')`); await tot(A, 'gelukt', VENSTER, 'instelling,makers'); gelijk('één maker', [s.zichtbaar(), s.t.makers.length, s.t.makers_items.length, Object.keys(s.bak).length], [['Yara'], 1, 1, 3]);
});

proef('Weggeveegd of nog niet af: je gaat verder waar je was, en je kunt hem bewaren voor later', async ({ A, wereld }) => {
  await open(A); await A.ev(`click('[data-act="mkrNieuw"]');await w(300)`); await vink(A); await vul(A, { voornaam: 'Bo', achternaam: 'Tan' }); await A.ev(`(await import('/src/core/sheets.js')).closeSheet();await w(500)`);
  await open(A); gelijk('de knop', await A.ev(`return $('[data-act="mkrNieuw"]').textContent`), 'Verder met Bo Tan'); await A.ev(`click('[data-act="mkrNieuw"]');await w(300)`); gelijk('alles staat er nog', await A.ev(`return [$('#mkr-voornaam').value,$('#mkr-toestemming').checked]`), ['Bo', true]);
  await A.ev(`click('[data-act="mkrBekijk"]');await w(100)`); await plaat(A, 'formulier-mist'); await A.ev(`click('[data-act="mkrLater"]')`); await tot(A, 'bewaard', VENSTER, 'instelling,makers'); gelijk('op de server', [wereld.makers.t.makers.length, wereld.makers.t.makers_items.length, wereld.makers.zichtbaar()], [1, 0, []]);
  await tot(A, 'in de lijst', `return [$('[data-act="mkrNieuw"]')?.textContent,$('[data-mkr-maker] .zacht')?.textContent]`, ['Maker toevoegen', 'Nog niet geplaatst']);
  await A.ev(`click('[data-act="mkrNieuw"]');await w(300)`); await vul(A, { voornaam: 'Foutje' }); await A.ev(`$('[data-act="mkrMeer"]').click();await w(100);click('[data-act="mkrGooi"]');await w(700);click('[data-act="mkrGooi"]');await w(400)`); gelijk('weggegooid', await A.ev(`return $('[data-act="mkrNieuw"]').textContent`), 'Maker toevoegen');
});

proef('Wijzigen, van Ontdek halen, maker van de week kiezen en verwijderen', async ({ A, wereld }) => {
  const s = wereld.makers; await open(A); await sleep(400); await plaat(A, 'lijst'); gelijk('de uitleg', await A.ev(`return $('#panel .small').textContent`), 'Er staan 3 makers klaar voor Ontdek. Vanaf 4 zien anderen de pagina.');
  await A.ev(`document.querySelectorAll('.mkrweek')[1].click();await w(500)`); await plaat(A, 'kies-week'); await A.ev(`click('[data-mkr-kies$="101"]')`); await tot(A, 'Selma volgende week', `return document.querySelectorAll('.mkrweek b')[1]?.textContent`, 'Selma Karaca'); gelijk('op de server', s.t.maker_weken.length, 2);
  await A.ev(`click('[data-mkr-maker$="101"]');await w(400)`); await plaat(A, 'wijzigen'); await vul(A, { voornaam: 'Selmaa' }); await A.ev(`click('[data-act="mkrBekijk"]');await w(400)`); gelijk('houdt haar week', await A.ev(`return [!!$('#mkr-week'),$('[data-act="mkrPlaats"]').textContent]`), [false, 'Opslaan']);
  await A.ev(`click('[data-act="mkrPlaats"]')`); await tot(A, 'opgeslagen', VENSTER, 'instelling,makers'); gelijk('de nieuwe naam, dezelfde foto', [s.t.makers[1].voornaam, s.t.makers[1].foto, s.zichtbaar().length], ['Selmaa', 'makers/1.webp', 3]);
  await A.ev(`click('[data-mkr-maker$="100"]');await w(300);click('[data-act="mkrEraf"]')`); await tot(A, 'eraf', VENSTER, 'instelling,makers'); gelijk('Bo is eraf', s.zichtbaar(), ['Selmaa', 'Ravi']); await tot(A, 'dat zie je bij deze week', `return $('.mkrweek small')?.textContent`, 'Nog niet geplaatst');
  await A.ev(`click('[data-mkr-maker$="102"]');await w(300);click('[data-act="mkrWeg"]')`); gelijk('eerst vragen', [await A.ev(`return $('[data-act="mkrWeg"]').textContent`), s.t.makers.length], ['Tik nogmaals om te verwijderen', 3]); await A.ev(`await w(700);click('[data-act="mkrWeg"]')`); await tot(A, 'weg', VENSTER, 'instelling,makers'); gelijk('Ravi is weg', [s.t.makers.length, s.t.makers_items.length], [2, 2]);
}, { makers: metMakers(3) });

proef('Met de echte pagina aan: de vierde maker zet je zo op Ontdek, en eraf halen zie je ook meteen', async ({ A }) => {
  const banen = `return [...document.querySelectorAll('#v-ontdek .fotonaam,#v-ontdek .baan h3')].map(e=>e.textContent.replace(/\\s+/g,' ').trim()).sort()`;
  await A.ev(`await tot(()=>!$('#intro'));__kb.navigate('tab',{id:'ontdek'});await w(600)`); await open(A); await invullen(A, { ...GOED, voornaam: 'Fleur', achternaam: 'Adema' }); await A.ev(`click('[data-act="mkrPlaats"]')`); await tot(A, 'geplaatst', VENSTER, 'instelling,makers');
  gelijk('de uitleg', await A.ev(`return $('#panel .small').textContent`), 'Er staan 4 makers op Ontdek.'); await tot(A, 'op Ontdek', banen, ['Bo Tan', 'Fleur Adema', 'Ravi Kanhai', 'Selma Karaca']);
  await A.ev(`(await import('/src/core/sheets.js')).closeSheet();await w(600)`); await plaat(A, 'ontdek');
  await open(A); await A.ev(`[...document.querySelectorAll('[data-mkr-maker]')].find(e=>e.textContent.includes('Fleur')).click();await w(300);click('[data-act="mkrEraf"]')`); await tot(A, 'eraf', VENSTER, 'instelling,makers'); await tot(A, 'niet meer op Ontdek', `return $('#v-ontdek').textContent.includes('Fleur Adema')`, false);
}, { makers: metMakers(3), vlaggen: [vlag('ontdekNieuw')] });

proef('Een bestand dat geen foto is', async ({ A }) => {
  await open(A); await A.ev(`click('[data-act="mkrNieuw"]');await w(300)`); await vink(A); const pad = map + '/geen.jpg'; writeFileSync(pad, 'dit is tekst'); await kies(A, 'foto', pad);
  await tot(A, 'melding', TOAST, 'Deze foto gaat niet open. Kies een andere.'); gelijk('het vak staat er weer', await A.ev(`return !!$('[data-mkr-foto="foto"]')`), true);
});

for (const [op, taal, breed] of [['telefoon', 'nl', 320], ['telefoon', 'en', 390], ['tablet', 'nl'], ['laptop', 'nl'], ['laptop', 'en']]) proef(`Alles past op het scherm (${op}${breed ? ' van ' + breed : ''}, ${taal})`, async ({ A }) => {
  if (breed) await A.doe('Emulation.setDeviceMetricsOverride', { width: breed, height: breed === 320 ? 568 : 760, deviceScaleFactor: 2, mobile: true });
  const past = async wat => { await sleep(350); await plaat(A, `${op}-${breed || ''}${taal}-${wat}`); gelijk(wat, await A.ev(`const p=$('#panel');return [p.scrollWidth-p.clientWidth,/undefined|null|NaN|makers\\./.test(p.innerHTML.replace(/<img[^>]*>/g,'')),[...p.querySelectorAll('button:not([data-act="back"]),select,.mkrvak')].filter(e=>e.offsetWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.textContent.slice(0,30))]`), [0, false, []]) };
  await open(A); await past('lijst'); await A.ev(`document.querySelectorAll('.mkrweek')[1].click()`); await past('week'); await A.ev(`(await import('/src/core/sheets.js')).back()`); await A.ev(`click('[data-act="mkrNieuw"]')`); await past('leeg'); await vink(A);
  await kies(A, 'foto', await maakFoto(A, 'past', { b: 1500, h: 2000, gx: 750, gy: 700, r: 300 })); await tot(A, 'het kader', `return !!$('.mkrkader')`, true); await past('gezicht'); await A.ev(`click('[data-act="mkrGoed"]')`); await tot(A, 'terug', `return !!$('.mkrvak.staand img')`, true);
  await kies(A, 'beeld', await maakFoto(A, 'past2', { b: 1920, h: 800, gx: 960, gy: 400, r: 100 })); await tot(A, 'beeld', `return !!$('.mkrvak.liggend img')`, true); await A.ev(`click('[data-act="mkrMeer"]')`); await vul(A, { ...GOED, achternaam: 'van der Meulen-Goudsblom' }); await past('meer'); await A.ev(`$('#panel').scrollTop=99999`); await past('onder');
  await A.ev(`click('[data-act="mkrBekijk"]')`); await tot(A, 'bekijken', `return !!$('#panel .fotonaam')`, true); await past('bekijken'); if (breed !== 320) gelijk('de knop staat meteen in beeld', await A.ev(`const k=$('[data-act="mkrPlaats"]').getBoundingClientRect(),n=$('#nav,nav').getBoundingClientRect();return k.bottom<=(n.top>300?n.top:innerHeight)`), true);
}, { op, taal, makers: metMakers(3) });

const [deel, delen] = (optie('deel') || '1/1').split('/').map(Number), rij = proeven.filter((p, i) => p.naam.toLowerCase().includes(alleen) && i % delen === deel - 1), t0 = Date.now(); let mis = 0;
async function doe(p) {
  let o = null; const begin = Date.now();
  try {
    o = await opstelling({ een: true, account: true, films: true, makers: p.makers, vlaggen: [vlag('makersBeheer'), ...p.vlaggen] }); await zetMaat(o, p.op);
    await o.A.ev(`(await import('/src/core/settings.js')).setSetting('taal','${p.taal}')`); await o.A.herlaad(); await p.fn(o);
    const f = o.A.fouten.filter(x => !/Sync mislukt|offline|Failed to fetch|Foto openen mislukt|status of 500/i.test(x)); if (f.length) throw new Error('fouten in de console: ' + f.slice(0, 3).join(' | '));
    console.log(`goed    ${p.naam} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
  } catch (e) { mis++; if (o && foto) await plaat(o.A, 'MIS-' + p.naam.slice(0, 20).replace(/\W/g, '_')).catch(() => {}); console.log(`MIS     ${p.naam}\n        ${e.message}` + (o?.A.fouten.length ? `\n        console: ${o.A.fouten.slice(0, 3).join(' | ')}` : '')) }
  if (o) await o.weg();
}
await Promise.all(Array.from({ length: 3 }, async () => { while (rij.length) await doe(rij.shift()) }));
console.log(`\n${mis ? mis + ' proef/proeven mis.' : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
rmSync(map, { recursive: true, force: true }); await sluit(); process.exit(mis ? 1 : 0);
