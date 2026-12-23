// De website op een tablet en een laptop (docs/plan-website.md, stap 6), in een echte Chrome: het menu links, een gesprek naast je gesprekken, de muis
// en het toetsenbord. Hoe het eruitziet staat op de foto's van breed.mjs; hier gaat het om wat er gebeurt.
// node tools/rooktest/breed-proef.mjs <url van een dev-server> [--alleen=<deel van de naam>] [--samen=<hoeveel proeven tegelijk>]
// Nagebootste Supabase en TMDB met verzonnen films: er gaat niets naar buiten. Duurt ongeveer een halve minuut. Exit 1 als een proef mislukt.
import { startChrome, sleep } from './tabbladen-chrome.mjs';
import { MATEN, SCHERMEN, klaarzetten, naarScherm } from './breed-schermen.mjs';
import { idVan } from './nepfilms.mjs';

const args = process.argv.slice(2), [url] = args.filter(a => !a.startsWith('--')), optie = (n, anders) => (args.find(a => a.startsWith(`--${n}=`)) || '').split('=')[1] || anders;
if (!url) { console.log('Gebruik: node tools/rooktest/breed-proef.mjs http://localhost:5173/'); process.exit(1) }
const { opstelling, sluit } = await startChrome(url);
setTimeout(() => { console.log('\nTOTALE TIMEOUT (150 s), gestopt.'); sluit().then(() => process.exit(1)) }, 150e3).unref();

const gelijk = (wat, echt, moet) => { if (JSON.stringify(echt) !== JSON.stringify(moet)) throw new Error(`${wat}: ${JSON.stringify(echt)}, verwacht ${JSON.stringify(moet)}`) };
const klopt = (wat, ja, echt = '') => { if (!ja) throw new Error(wat + (echt === '' ? '' : ': ' + JSON.stringify(echt))) };
const maat = (t, naam) => { const [width, height, vinger] = MATEN[naam]; return t.doe('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: vinger, screenWidth: width, screenHeight: height }).then(() => t.doe('Emulation.setTouchEmulationEnabled', { enabled: vinger })).then(() => sleep(250)) };
/** Wacht tot de code hetzelfde teruggeeft als verwacht (hooguit 2,5 s). */
async function tot(t, wat, code, moet) { let nu; for (let i = 0; i < 50; i++) { nu = await t.ev(code); if (JSON.stringify(nu) === JSON.stringify(moet)) return; await sleep(50) } gelijk(wat, nu, moet) }
/** Het midden van een knop. Na het wachten opnieuw opzoeken: intussen kan de lijst opnieuw getekend zijn. */
const plek = (t, sel) => t.ev(`await tot(()=>!$('#intro'));const zoek=()=>{const e=$(${JSON.stringify(sel)});if(!e)throw new Error('niet gevonden: '+${JSON.stringify(sel)});return e};zoek().scrollIntoView({block:'nearest'});await w(80);const r=zoek().getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]`);
const muis = (t, type, x, y, extra = {}) => t.doe('Input.dispatchMouseEvent', { type, x, y, ...extra });
/** Klikken zoals een mens, met de muis op die plek: ligt er iets overheen, dan raakt hij dat. */
async function klik(t, sel) { const [x, y] = await plek(t, sel); await muis(t, 'mouseMoved', x, y); for (const type of ['mousePressed', 'mouseReleased']) await muis(t, type, x, y, { button: 'left', clickCount: 1 }); await sleep(120) }
/** De muisknop indrukken, de Vrienden-tab opnieuw laten tekenen (alsof er net een bericht binnenkomt), en loslaten. */
async function klikMidden(t, sel) {
  const [x, y] = await plek(t, sel), knop = { x, y, button: 'left', clickCount: 1 }; await t.ev(`window.__was=$(${JSON.stringify(sel)})`); await muis(t, 'mousePressed', x, y, knop);
  await t.ev(`(await import('/src/core/dom.js')).vergeetHtml($('#v-sociaal'));(await import('/src/core/shell.js')).buildTab('sociaal')`); gelijk('de oude knop is weg', await t.ev('return window.__was.isConnected'), false); await muis(t, 'mouseReleased', x, y, knop);
}
/** Een gesprek openen, en wachten tot de beelden erin staan: daarna tekent het niet meer opnieuw onder de muis. */
const gesprek = async (t, id) => { await klik(t, `[data-gesprek="${id}"]`); await tot(t, id + ' naast de lijst', NAAST, ['gesprek:' + id, true, true, id]); await sleep(400) };
const CODES = { PageDown: 34, Enter: 13, Escape: 27, Tab: 9 };
async function toets(t, key) { const k = { key, code: key, windowsVirtualKeyCode: CODES[key], ...(key === 'Enter' ? { text: '\r' } : {}) }; await t.doe('Input.dispatchKeyEvent', { type: 'keyDown', ...k }); await t.doe('Input.dispatchKeyEvent', { type: 'keyUp', ...k }); await sleep(120) }

/** [welke vensters open zijn, staat het naast de lijst, werkt de lijst nog, wat is er in de lijst gemarkeerd] */
const NAAST = `const m=await import('/src/core/sheets.js'),a=$('#v-sociaal [aria-current]');return [m.stapel().map(d=>d.k+':'+(d.id??d.naam??d.cur?.f.id??'')).join(' '),m.isNaast(),!$('#scroller').inert,a?a.dataset.gesprek||a.dataset.groep:null]`;
const naarChat = async t => { await klik(t, '#tabs [data-tab="sociaal"]:not(.merk)'); await klik(t, '[data-soc="chat"]'); await tot(t, 'de gesprekken', `return !!$('[data-gesprek="milan"]')`, true) };

const proeven = [], proef = (naam, op, fn, opties = {}) => proeven.push({ naam, op, fn, opties });

proef('Het menu staat links en werkt ook met een film open', 'laptop', async ({ A }) => {
  gelijk('menu links, en met Tab vooraan', await A.ev(`const r=$('#tabs').getBoundingClientRect();return [r.left,r.top,r.height===innerHeight,$('#tabs').nextElementSibling.id]`), [0, 0, true, 'scroller']);
  await A.ev(`await open(${idVan(10)})`); await tot(A, 'film over de hele pagina', NAAST, [`film:${idVan(10)}`, false, false, null]);
  klopt('de film begint naast het menu', await A.ev(`return Math.round($('#panel').getBoundingClientRect().left)===Math.round($('#tabs').getBoundingClientRect().right)`));
  await klik(A, '#tabs [data-tab="profiel"]'); await tot(A, 'profiel, film dicht', `return [$('#sheet').hidden,$('#v-profiel').hidden]`, [true, false]);
});

proef('Een gesprek staat naast je gesprekken; een ander gesprek komt ervoor in de plaats', 'laptop', async ({ A }) => {
  await naarChat(A); klopt('rechts staat wat je kunt doen', await A.ev(`return !!$('.vkies p')`));
  await gesprek(A, 'milan'); gelijk('je kunt meteen typen', await A.ev('return document.activeElement.id'), 'ch-tekst');
  await gesprek(A, 'jip');
  const n = await A.ev('return history.length'); await klik(A, '[data-gesprek="jip"]'); await tot(A, 'nog eens op Jip: niets', NAAST, ['gesprek:jip', true, true, 'jip']); gelijk('geschiedenis', await A.ev('return history.length'), n);
  await A.ev('history.back()'); await tot(A, 'de terugknop van de browser: weer alleen de lijst', NAAST, ['', false, true, null]); await gesprek(A, 'milan');
  await klik(A, '#panel .kopbalk .kmid'); await tot(A, 'Samen ernaast, Milan blijft gemarkeerd', NAAST, ['gesprek:milan vriend:demo-milan', true, true, 'milan']);
  await klik(A, '#panel .kopbalk .kn'); await tot(A, 'terug naar het gesprek', NAAST, ['gesprek:milan', true, true, 'milan']);
  await toets(A, 'Escape'); await tot(A, 'Escape sluit het gesprek', NAAST, ['', false, true, null]);
});

proef('Een film uit een gesprek krijgt de hele pagina, en daarna sta je weer in het gesprek', 'laptop', async ({ A }) => {
  await naarChat(A); await gesprek(A, 'milan'); const id = await A.ev(`return $('#panel .gbeeld').dataset.open`);
  await klik(A, '#panel .gbeeld'); await tot(A, 'film over alles', NAAST, [`gesprek:milan film:${id}`, false, false, null]); await klik(A, '#panel .fbalk .kn'); await tot(A, 'weer ernaast', NAAST, ['gesprek:milan', true, true, 'milan']);
});

proef('Van deel wisselen sluit wat ernaast stond; een groep staat ook naast de lijst', 'laptop', async ({ A }) => {
  await naarChat(A); await gesprek(A, 'milan'); await klik(A, '[data-soc="groepen"]'); await tot(A, 'niets open', NAAST, ['', false, true, null]);
  await klik(A, '[data-groep="groep-club"]'); await tot(A, 'de groep ernaast', NAAST, ['groep:groep-club', true, true, 'groep-club']); await klik(A, '#panel [data-act="groepChat"]');
  await tot(A, 'het groepsgesprek ernaast', `const [v,naast]=await (async()=>{${NAAST}})();return [v.split(' ').length,naast]`, [2, true]);
  await klik(A, '[data-soc="act"]'); await tot(A, 'Activiteiten: niets open', NAAST, ['', false, true, null]); klopt('geen lege kolom rechts', await A.ev(`return !$('.vkies')`));
});

proef('Een ongelezen gesprek blijft op zijn plek als je het opent', 'laptop', async ({ A }) => {
  const rij = `return [...document.querySelectorAll('#v-sociaal [data-gesprek]')].map(b=>b.dataset.gesprek).join()`;
  await naarChat(A); const voor = await A.ev(rij); await klik(A, '[data-gesprek="milan"]'); await sleep(200); gelijk('zelfde volgorde', await A.ev(rij), voor); gelijk('wel gelezen', await A.ev(`return !!$('[data-gesprek="milan"] .vteller')`), false);
  await klik(A, '[data-soc="nieuw"]'); const nieuw = await A.ev(rij); klopt('Milan is hier weg', !nieuw.includes('milan'), nieuw); const eerste = nieuw.split(',')[0];
  await klik(A, `[data-gesprek="${eerste}"]`); await sleep(200); gelijk('blijft staan terwijl je leest', await A.ev(rij), nieuw); await klik(A, '[data-soc="chat"]'); await klik(A, '[data-soc="nieuw"]'); klopt('daarna weg', !(await A.ev(rij)).includes(eerste));
});

proef('Een klik gaat niet verloren als de lijst zich net dan opnieuw tekent', 'laptop', async ({ A }) => {
  await naarChat(A); await sleep(600); await klikMidden(A, '[data-gesprek="jip"]'); await tot(A, 'Jip open', NAAST, ['gesprek:jip', true, true, 'jip']);
  const n = await A.ev('return history.length'); await klikMidden(A, '[data-gesprek="milan"]'); await tot(A, 'Milan open', NAAST, ['gesprek:milan', true, true, 'milan']); gelijk('één klik, geen twee', await A.ev('return history.length'), n);
});

proef('Venster smaller en weer breder: het gesprek blijft open', 'laptop', async ({ A }) => {
  await naarChat(A); await gesprek(A, 'milan'); await A.ev(`const e=$('#ch-tekst');e.value='halve zin';e.dispatchEvent(new Event('input',{bubbles:true}))`);
  await maat(A, 'telefoon'); await tot(A, 'op een telefoon over het hele scherm', NAAST, ['gesprek:milan', false, false, null]);
  gelijk('met een terugknop en de tekst nog', await A.ev(`const r=$('#panel .kopbalk .kn').getBoundingClientRect();return [r.width>0,$('#ch-tekst').value,$('#tabs').nextElementSibling.id,$('#panel').clientWidth]`), [true, 'halve zin', 'swipe', 390]);
  await maat(A, 'laptop'); await tot(A, 'weer ernaast', NAAST, ['gesprek:milan', true, true, 'milan']); gelijk('de tekst', await A.ev(`return $('#ch-tekst').value`), 'halve zin');
  await maat(A, 'tablet'); await tot(A, 'op een tablet over de pagina', NAAST, ['gesprek:milan', false, false, null]); gelijk('het menu blijft', await A.ev(`return [$('#tabs').inert,$('#panel').getBoundingClientRect().left]`), [false, 76]);
});

proef('Pijlen bij een rij die opzij rolt, alleen met de muis erop', 'laptop', async ({ A }) => {
  const pijlen = `const [l,r]=document.querySelectorAll('.rijpijl');return l?[!l.hidden,!r.hidden]:null`;
  await klik(A, '#tabs [data-tab="sociaal"]'); await klik(A, '[data-vriend="demo-milan"]'); await tot(A, 'nog geen pijlen', pijlen, null);
  const [x, y] = await plek(A, '.swie button'); await muis(A, 'mouseMoved', x, y); await tot(A, 'pijl naar rechts', pijlen, [false, true]);
  await klik(A, '.rijpijl:not(.links)'); await tot(A, 'de rij rolde', `return $('.swie').scrollLeft > 200`, true); await tot(A, 'nu ook naar links', `return !document.querySelector('.rijpijl.links').hidden`, true);
  await muis(A, 'mouseMoved', 800, 850); await tot(A, 'muis weg, pijlen weg', pijlen, [false, false]);
});

proef('De pagina rolt met het toetsenbord zonder eerst te klikken', 'laptop', async ({ A }) => {
  await A.ev(`await tot(()=>!$('#intro'));$('#v-zoek').style.minHeight='3000px';document.activeElement?.blur()`); await toets(A, 'PageDown'); await sleep(400);
  const y1 = await A.ev(`return $('#scroller').scrollTop`); klopt('Page Down rolt', y1 > 300, y1);
  await klik(A, '#tabs [data-tab="profiel"]'); await sleep(200); await toets(A, 'PageDown'); await sleep(400); klopt('ook net na een klik in het menu', await A.ev(`return $('#scroller').scrollTop`) > 200);
  await A.ev(`await open(${idVan(10)})`); await toets(A, 'PageDown'); await sleep(400); klopt('en in een open film', await A.ev(`return $('#panel').scrollTop`) > 100);
});

proef('Met het toetsenbord een film openen en sluiten: je staat weer op dezelfde poster', 'laptop', async ({ A }) => {
  await A.ev(`await tot(()=>!$('#intro'));$('.top10 [data-open]').focus()`); await toets(A, 'Tab'); const id = await A.ev(`return document.activeElement.dataset.open`); klopt('op een poster', !!id);
  await toets(A, 'Enter'); await tot(A, 'in het venster', `return document.activeElement.id`, 'panel'); await toets(A, 'Escape'); await tot(A, 'weer op de poster', `return document.activeElement.dataset.open`, id);
});

proef('Een korte vraag is een venster in het midden, met een kruisje, en ernaast klikken sluit het', 'laptop', async ({ A }) => {
  await klik(A, '#tabs [data-tab="browse"]'); const open = `(await import('/src/core/sheets.js')).show({k:'fcats'});await w(400)`;
  await A.ev(open); const r = await A.ev(`const r=$('#panel').getBoundingClientRect();return [r.width,Math.round(r.left+r.width/2-innerWidth/2),r.top>20,r.bottom<innerHeight-20,$('#tabs').inert]`); gelijk('in het midden', r, [480, 0, true, true, true]);
  await klik(A, '.vsluit'); await tot(A, 'dicht met het kruisje', `return $('#sheet').hidden`, true);
  await A.ev(open); await muis(A, 'mousePressed', 60, 500, { button: 'left', clickCount: 1 }); await muis(A, 'mouseReleased', 60, 500, { button: 'left', clickCount: 1 }); await tot(A, 'dicht door ernaast te klikken', `return $('#sheet').hidden`, true);
});

/** [welke schermen open zijn, ligt er een pagina achter, hoe ver is die gerold, is het bovenste scherm een hele pagina] */
const STAPEL = `const m=await import('/src/core/sheets.js'),a=$('.achter'),p=$('#panel');return [m.stapel().map(d=>d.k).join(' '),!!a&&!!a.firstElementChild,Math.round((a||p).scrollTop),p.classList.contains('kaal')]`;
proef('Een klein venster ligt over de film; sluit je het, dan sta je weer in de film', 'laptop', async ({ A }) => {
  const id = idVan(10), film = ['film', false, 60, true], erop = ['film lpick', true, 60, false];
  await A.ev(`await open(${id})`); await tot(A, 'de film', STAPEL, ['film', false, 0, true]); await sleep(500); await A.ev(`$('#panel').scrollTop=60`); await sleep(100); await tot(A, 'iets gerold', STAPEL, film);
  const kies = async () => { await A.ev(`(await import('/src/core/sheets.js')).show({k:'lpick',id:${id}})`); await tot(A, 'het venster over de film', STAPEL, erop); await sleep(250) };
  await kies(); klopt('de film is erachter te zien, en doet niets', await A.ev(`const a=$('.achter');return a.inert&&!!a.querySelector('.fkop')&&getComputedStyle(a).opacity==='1'`)); await toets(A, 'Escape'); await tot(A, 'Escape: weer in de film', STAPEL, film);
  await kies(); await muis(A, 'mousePressed', 60, 700, { button: 'left', clickCount: 1 }); await muis(A, 'mouseReleased', 60, 700, { button: 'left', clickCount: 1 }); await tot(A, 'ernaast klikken: weer in de film', STAPEL, film);
  await kies(); await klik(A, '#panel .vsluit'); await tot(A, 'het kruisje: weer in de film', STAPEL, film);
  await kies(); await A.ev('history.back()'); await tot(A, 'de terugknop van de browser: weer in de film', STAPEL, film);
  await kies(); await A.ev(`(await import('/src/core/sheets.js')).show({k:'list',lid:(await import('/src/core/store/index.js')).store.lists.all()[0].id})`); await tot(A, 'een lijst erbovenop', STAPEL, ['film lpick list', false, 0, true]); await A.ev(`(await import('/src/core/sheets.js')).back()`); await tot(A, 'terug van een pagina naar het venster: de film ligt er weer achter', STAPEL, erop); await toets(A, 'Escape'); await tot(A, 'terug in de film', STAPEL, film);
  await toets(A, 'Escape'); await tot(A, 'nog eens Escape: de film dicht', `return $('#sheet').hidden`, true); klopt('er blijft niets achter', await A.ev(`return !$('.achter')`));
});

proef('Een klein venster over wat naast de lijst staat; Escape gaat steeds één stap terug', 'laptop', async ({ A }) => {
  await naarChat(A); await gesprek(A, 'milan'); await klik(A, '#panel .kopbalk .kmid'); await tot(A, 'Samen', NAAST, ['gesprek:milan vriend:demo-milan', true, true, 'milan']); await klik(A, '#panel [data-persoon-menu]');
  await tot(A, 'het menu erover, de lijst doet even niets', NAAST, ['gesprek:milan vriend:demo-milan persoonMenu:demo-milan', true, false, 'milan']);
  gelijk('Samen staat nog op zijn plek', await A.ev(`const a=$('.achter').getBoundingClientRect(),l=$('#scroller').getBoundingClientRect();return [a.left===l.right,a.right===innerWidth]`), [true, true]);
  await toets(A, 'Escape'); await tot(A, 'terug in Samen', NAAST, ['gesprek:milan vriend:demo-milan', true, true, 'milan']); await toets(A, 'Escape'); await tot(A, 'terug in het gesprek', NAAST, ['gesprek:milan', true, true, 'milan']);
  await klik(A, '#ch-tekst'); await A.doe('Input.insertText', { text: 'tot zo' }); await toets(A, 'Escape'); await tot(A, 'Escape tijdens het typen: het gesprek en je tekst blijven', `const m=await import('/src/core/sheets.js');return [m.topS()?.k,$('#ch-tekst').value,document.activeElement.id==='ch-tekst']`, ['gesprek', 'tot zo', false]);
  await toets(A, 'Escape'); await tot(A, 'nog eens Escape: dicht', NAAST, ['', false, true, null]);
});

proef('Alleen het toetsenbord: van film naar maker en terug sta je steeds op de knop waar je was', 'laptop', async ({ A }) => {
  await klik(A, '#tabs [data-tab="profiel"]:not(.merk)'); await tot(A, 'profiel', `return !!$('#v-profiel [data-open]')`, true); await toets(A, 'Tab');
  const poster = await A.ev(`const b=$('#v-profiel [data-open]');b.focus();return b.dataset.open`), hier = `return document.activeElement.dataset.open||null`;
  await A.ev(`window.__was=document.activeElement;const v=$('#v-profiel');v.innerHTML=v.innerHTML`); gelijk('opnieuw getekend', await A.ev('return window.__was.isConnected'), false); await tot(A, 'en nog steeds op dezelfde poster', hier, poster); await toets(A, 'Enter'); await tot(A, 'de film, met het toetsenbord erin', `return [$('#sheet').hidden,$('#panel').contains(document.activeElement)]`, [false, true]);
  await tot(A, 'de makers zijn er', `return !!$('#panel [data-person]')`, true); const wie = await A.ev(`const b=$('#panel [data-person]');b.focus();return b.dataset.person`); await toets(A, 'Enter');
  await tot(A, 'de maker, met het toetsenbord erin', `const m=await import('/src/core/sheets.js');return [m.stapel().map(d=>d.k).join(' '),$('#panel').contains(document.activeElement)]`, ['film person', true]);
  await toets(A, 'Escape'); await tot(A, 'terug op de naam van de maker', `return document.activeElement.dataset.person||null`, wie); await toets(A, 'Escape'); await tot(A, 'terug op de poster', `return [$('#sheet').hidden,document.activeElement.dataset.open||null]`, [true, poster]);
});

proef('Zoeken: hele rijen posters, en genoeg om te kunnen rollen', 'groot', async ({ A }) => {
  await klik(A, '#tabs [data-tab="browse"]'); await klik(A, '[data-qg="35"]'); await tot(A, 'er zijn posters', `return !!$('#v-browse .gcard')`, true); await sleep(300);
  const [n, kolommen, alles] = await A.ev(`const {BR,brFilms}=await import('/src/features/zoeken/bladeren.js'),g=$('#v-browse .gcard').parentElement;return [g.children.length,getComputedStyle(g).gridTemplateColumns.split(' ').length,BR.page>=BR.total&&!brFilms().slice(BR.toon).length]`);
  gelijk('acht naast elkaar', kolommen, 8); klopt('hele rijen, of alles wat er is', n > 0 && (n % 8 === 0 || alles), [n, alles]);
});

/** Ontdek: [bij welk huis sta je, bij welk huis brandt het licht] */
const HUIS = `return ['.huis','.lamp'].map(k=>[...document.querySelectorAll('#v-ontdek '+k)].findIndex(e=>k==='.huis'?!e.hidden:e.classList.contains('aan')))`;
const bijHuis = async (t, wat, i) => { await tot(t, wat, HUIS, [i, i]); await t.ev(`const s=$('#v-ontdek .straat');for(let i=0,was=-1;i<30&&was!==s.scrollLeft;i++){was=s.scrollLeft;await w(90)}`) };   // en de straat staat weer stil
const naarOntdek = async t => { await klik(t, '#tabs [data-tab="ontdek"]:not(.merk)'); await bijHuis(t, 'de straat, bij huis 1', 1) };
/** Rollen met een muiswiel of trackpad, met de muis op de straat. */
const rolStraat = async (t, deltaX, deltaY = 0) => { const [x, y] = await t.ev(`const r=$('#v-ontdek .straat').getBoundingClientRect();return [r.left+r.width/2,Math.min(innerHeight-20,r.top+200)]`); await muis(t, 'mouseWheel', x, y, { deltaX, deltaY }); await sleep(450) };

proef('Ontdek: elk huis, de pijlen en het programma brengen je naar de goede deur, en de rest van de pagina blijft staan', 'laptop', async ({ A }) => {
  await naarOntdek(A); const plekken = `const a=$('#v-ontdek').getBoundingClientRect().top;return ['.pijlen','.mkagenda'].map(k=>Math.round($('#v-ontdek '+k).getBoundingClientRect().top-a))`, voor = await A.ev(plekken);
  for (const i of [0, 1, 2, 3, 4, 5, 6]) { await klik(A, `[data-straat="${i}"]`); await bijHuis(A, `huis ${i}`, i); gelijk(`bij huis ${i} staan de pijlen en het programma op hun plek`, await A.ev(plekken), voor) }
  gelijk('de laatste deur: verder kan niet', await A.ev(`return $('[data-straat-stap="1"]').getAttribute('aria-disabled')`), 'true'); await klik(A, '[data-straat-stap="-1"]'); await bijHuis(A, 'een deur terug', 5);
  await klik(A, '[data-agenda-huis="2"]'); await bijHuis(A, 'uit het programma', 2); await sleep(400); klopt('de straat is in beeld', await A.ev(`const r=$('#v-ontdek .straat').getBoundingClientRect();return r.top>=-2&&r.top<innerHeight/2`));
});

proef('Ontdek met het toetsenbord: met Tab langs de deuren blijft het licht waar het was, Enter kiest', 'laptop', async ({ A }) => {
  await naarOntdek(A); await A.ev(`$('#v-ontdek .foto').focus()`); const hier = `return document.activeElement.dataset.straat??null`;
  for (const i of [0, 1, 2, 3, 4, 5]) { await toets(A, 'Tab'); await sleep(150); gelijk('Tab', await A.ev(hier), String(i)); gelijk('nog steeds bij huis 1', await A.ev(HUIS), [1, 1]) }
  klopt('de deur is in beeld', await A.ev(`const r=document.activeElement.getBoundingClientRect();return r.left>=$('#v-ontdek').getBoundingClientRect().left-1&&r.right<=innerWidth+1`)); await toets(A, 'Enter'); await bijHuis(A, 'Enter: naar huis 5', 5);
});

proef('Ontdek met een trackpad: een tikje of naar beneden rollen kiest niets, doorrollen brengt je langs elk huis', 'laptop', async ({ A }) => {
  await naarOntdek(A); await rolStraat(A, 0, 240); klopt('de pagina rolt', await A.ev(`return $('#scroller').scrollTop>100`)); gelijk('naar beneden: zelfde huis', await A.ev(HUIS), [1, 1]);
  await rolStraat(A, 30); gelijk('een tikje opzij: zelfde huis', await A.ev(HUIS), [1, 1]); const langs = new Set([1]);
  for (let i = 0; i < 14; i++) { await rolStraat(A, 80); langs.add((await A.ev(HUIS))[0]) } gelijk('langs alle deuren', [...langs], [1, 2, 3, 4, 5, 6]); await rolStraat(A, -3000); await bijHuis(A, 'helemaal terug', 0);
});

proef('Ontdek op een heel breed scherm: de straat staat in het midden, en elke deur doet het', 'groot', async ({ A }) => {
  await naarOntdek(A); await klik(A, '[data-straat="2"]'); await bijHuis(A, 'huis 2', 2); await sleep(700); await rolStraat(A, 100); klopt('naar rechts rollen: nooit naar links', (await A.ev(HUIS))[0] >= 2);
  await A.doe('Emulation.setDeviceMetricsOverride', { width: 2560, height: 1300, deviceScaleFactor: 1, mobile: false }); await sleep(400);
  gelijk('in het midden, niets te rollen', await A.ev(`const s=$('#v-ontdek .straat'),d=s.firstElementChild.getBoundingClientRect(),r=s.getBoundingClientRect();return [Math.abs((d.left-r.left)-(r.right-d.right))<2,s.scrollWidth<=s.clientWidth]`), [true, true]);
  for (const i of [6, 0]) { await klik(A, `[data-straat="${i}"]`); await bijHuis(A, `huis ${i}`, i) }
});

proef('Ontdek: maak je het venster breder of smaller, dan blijf je bij hetzelfde huis', 'laptop', async ({ A }) => {
  await naarOntdek(A); await klik(A, '[data-agenda-huis="5"]'); await bijHuis(A, 'huis 5', 5); await sleep(700);
  for (const width of [1110, 1690, 1180, 1500]) { await A.doe('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false }); await sleep(350); gelijk(`op ${width} breed`, await A.ev(HUIS), [5, 5]);
    klopt(`de deur is op ${width} in beeld`, await A.ev(`const r=$('[data-straat="5"]').getBoundingClientRect();return r.left>=$('#v-ontdek').getBoundingClientRect().left-60&&r.right<=innerWidth+1`)) }
});

proef('Ontdek: van een laptop naar een telefoon en terug krijg je steeds het goede titelbeeld', 'laptop', async ({ A }) => {
  const beeld = bak => `const f=$('${bak} .foto'),r=f.getBoundingClientRect();return [!!f.querySelector('.fotozegt'),/groot/.test(f.querySelector('img:last-of-type').src),getComputedStyle(f.querySelector('br')).display!=='none',Math.abs(r.height/r.width-580/390)<.01]`;
  await naarOntdek(A); await tot(A, 'laptop: breed beeld met citaat', beeld('#v-ontdek'), [true, true, false, false]); await maat(A, 'telefoon'); await tot(A, 'telefoon: staande foto', beeld('#v-ontdek'), [false, false, true, true]);
  await klik(A, '#v-ontdek .foto'); await tot(A, 'de makerpagina op een telefoon', beeld('#panel'), [false, false, true, true]); await maat(A, 'tablet'); await tot(A, 'op een tablet', beeld('#panel'), [false, true, false, false]);
  await toets(A, 'Escape'); await tot(A, 'en Ontdek erachter ook', `return $('#sheet').hidden`, true); await tot(A, 'tablet: breed beeld', beeld('#v-ontdek'), [true, true, false, false]);
});

proef('Op een telefoon verandert er niets', 'telefoon', async ({ A }) => {
  gelijk('menu onderaan, zonder namen', await A.ev(`const r=$('#tabs').getBoundingClientRect();return [Math.round(r.bottom),r.width,getComputedStyle($('.merk')).display,getComputedStyle($('#tabs [data-tab="profiel"] span')).display,$('#tabs').nextElementSibling.id]`), [844, 390, 'none', 'none', 'swipe']);
  await A.ev(`click('#tabs [data-tab="sociaal"]:not(.merk)');await w(200);click('[data-soc="chat"]');await w(200)`); klopt('geen lege kolom', await A.ev(`return !$('.vkies')`)); await A.ev(`click('[data-gesprek="milan"]');await w(400)`);
  gelijk('gesprek over het hele scherm, geen toetsenbord uit zichzelf', await A.ev(`return [$('#panel').clientWidth,$('#scroller').inert,$('#tabs').inert,document.activeElement.id==='ch-tekst']`), [390, true, true, false]);
});

proef('Noodrem: met de vlag uit is het op een laptop weer één smalle strook', 'laptop', async ({ A }) => {
  gelijk('geen groot scherm', await A.ev(`return [document.documentElement.classList.contains('groot'),$('#tabs').nextElementSibling.id,Math.round($('#v-zoek').getBoundingClientRect().width)]`), [false, 'swipe', 680]);
}, { vlaggen: [{ naam: 'grootScherm', aan: false, waarde: null }] });

proef('De welkomstpagina: op elke maat past alles, staan de knoppen in beeld en is het vel heel', 'laptop', async ({ A }) => {
  const hier = `await tot(()=>!$('#poort').hidden&&$('#poort .welkom')&&!$('#intro'))`; await A.ev(hier);
  for (const [width, height] of [[375, 667], [390, 844], [430, 932], [700, 1000], [820, 1180], [990, 1300], [1024, 700], [1180, 820], [1366, 768], [1440, 900], [1920, 1080]]) {
    await A.doe('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await sleep(120);
    // het vel ligt 2,5 graad schuin: h = hoeveel zijn bovenrand aan de rechterkant hoger uitkomt. Zoveel ruimte moet erboven zijn
    const mis = await A.ev(`const p=$('#poort'),k=[...document.querySelectorAll('.wknoppen .btn')].map(e=>e.getBoundingClientRect()),v=$('.wvel'),knipt=getComputedStyle(v).overflow==='hidden',s=$('.wvak'),h=Math.sin(2.5*Math.PI/180)*Math.min(innerWidth,s.offsetWidth)/2;
      return [p.scrollWidth>p.clientWidth&&'rolt opzij',k.some(b=>b.bottom>innerHeight||b.right>innerWidth)&&'knop buiten beeld',k.length!==2&&'geen twee knoppen',knipt&&parseFloat(getComputedStyle(v).paddingTop)<h&&'het vel is afgesneden'].filter(Boolean)`);
    if (mis.length) throw new Error(`${width} bij ${height}: ${mis.join(', ')}`);
  }
  await maat(A, 'laptop'); await toets(A, 'Tab'); gelijk('Tab: eerst account maken', await A.ev(`return document.activeElement.dataset.poort`), 'registreren'); await toets(A, 'Tab'); await toets(A, 'Enter');
  await tot(A, 'Enter opent het inlogscherm, en je kunt meteen typen', `return document.activeElement.id`, 'p-email'); await A.ev('history.back()'); await A.ev(hier);
}, { account: false, uitgelogd: true });

// Elk scherm op een paar breedtes: alleen een rij mag opzij rollen, nooit de pagina zelf. En het etiket op het vel past altijd.
const DELEN = [['Start, Ontdek en Zoeken', 'start', 'ontdek', 'maker', 'zoeken', 'zoeken-typen', '-zoekveld-leeg', 'zoeken-genre', 'filters', '-filters-weg'], ['Film en vensters', 'film', 'film-nieuw', 'film-invoer', 'persoon', 'streaming', 'toevoegen', 'lijst-kiezen', 'film-lijst', 'kies-beeld'],
  ['Profiel', 'profiel', 'profiel-films', 'profiel-dagboek', 'profiel-lijsten', 'profiel-kijk', '-profiel-terug', 'lijst', 'jaaroverzicht', 'instellingen'], ['Vrienden', 'vrienden', 'vrienden-chat', 'vrienden-groepen', 'gesprek', 'samen', 'groep', 'nieuw-gesprek', 'film-sturen', 'nieuwe-groep', 'films-van-vriend']];
for (const [deel, ...namen] of DELEN) proef(`Van smal tot breed loopt er niets zijwaarts uit beeld: ${deel}`, 'laptop', async ({ A }) => {
  for (const s of SCHERMEN.filter(x => namen.includes(x[0]))) {
    if (!await naarScherm({ A }, s)) continue;
    for (const width of [390, 700, 1024, 1366, 1440, 1920]) {
      await A.doe('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false }); await sleep(150);
      const mis = await A.ev(`const v=$('#sheet').hidden?$('#scroller'):$('#panel'),h=$('.velkop')?.lastElementChild.getBoundingClientRect(),o=$('.velvoet')?.firstElementChild?.getBoundingClientRect();return v.scrollWidth>v.clientWidth+1?'rolt '+(v.scrollWidth-v.clientWidth)+' px opzij':h?.width&&o?.width&&innerWidth>=700&&o.top<h.bottom-1?'etiket loopt in elkaar':''`);
      if (mis) throw new Error(`${s[0]} op ${width} breed: ${mis}`);
    }
    await maat(A, 'laptop');
  }
});

// ---- draaien: een paar tegelijk ----
const alleen = optie('alleen', '').toLowerCase(), rij = proeven.filter(p => p.naam.toLowerCase().includes(alleen)), t0 = Date.now(); let mis = 0;
async function doe(p) {
  let o = null; const begin = Date.now();
  try {
    o = await opstelling({ een: true, account: true, films: true, ...p.opties }); await (p.opties.uitgelogd ? maat(o.A, p.op) : klaarzetten(o, p.op)); await o.A.ev(`await tot(()=>!$('#intro'))`); await p.fn(o);
    const f = o.A.fouten.filter(x => !/Sync mislukt|offline|Failed to fetch|AuthRetryable/i.test(x)); if (f.length) throw new Error('fouten in de console: ' + f.slice(0, 3).join(' | '));
    console.log(`goed    ${p.naam} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
  } catch (e) { mis++; console.log(`MIS     ${p.naam}\n        ${e.message}` + (o?.A.fouten.length ? `\n        console: ${o.A.fouten.slice(0, 3).join(' | ')}` : '')) }
  if (o) await o.weg();
}
await Promise.all(Array.from({ length: +optie('samen', 4) }, async () => { while (rij.length) await doe(rij.shift()) }));
console.log(`\n${mis ? mis + ' proef/proeven mis.' : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
await sluit(); process.exit(mis ? 1 : 0);
