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
const CODES = { PageDown: 34, Enter: 13, Escape: 27, Tab: 9, ArrowDown: 40, ArrowLeft: 37 };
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

/** Wat er op een pagina hoort te staan. De zaal zet zijn menu en zijn knop pas neer als de pagina al 'complete' is, op een drukke computer een halve tel later. */
const INHOUD = { '/bioscoopavond': `$('.tabs a[href="/zoeken"]')&&$('#b-neem,#b-midden button')` };
/** Een klik die naar een andere pagina van de website gaat, en wachten tot die er staat (hooguit 10 s). */
async function naarPagina(t, doe, pad) {
  const erIs = `return !!(window.__r&&document.readyState==='complete'&&location.pathname===${JSON.stringify(pad)}&&(${INHOUD[pad] || true}))`; await doe();
  for (let i = 0; i < 200; i++) { await sleep(50); try { if (await t.ev(erIs)) return } catch (e) { /* hij wisselt net van pagina */ } }
  throw new Error('kwam niet op ' + pad + ', of er bleef iets weg');
}
proef("Fillem's Cinema staat onder Profiel, en het menu brengt je ook weer terug", 'laptop', async ({ A }) => {
  const knoppen = `return [...document.querySelectorAll('.tabs > :not(.merk)')].map(e=>e.getAttribute('aria-label'))`, plekken = `return [...document.querySelectorAll('.tabs > *')].map(e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height].map(Math.round).join(' ')})`;
  const alle = ['Start', 'Ontdek', 'Zoeken', 'Vrienden', 'Profiel', "Fillem's Cinema"], zaal = '#tabs a[href="/bioscoopavond"]', nu = `return $('.tabs [aria-current]').getAttribute('aria-label')`;
  gelijk('onder Profiel', await A.ev(knoppen), alle); const waar = await A.ev(plekken); await klik(A, '#tabs [data-tab="profiel"]'); await tot(A, 'op Profiel', nu, 'Profiel');
  await naarPagina(A, () => klik(A, zaal), '/bioscoopavond'); gelijk('de zaal', await A.ev(`return [document.title,$('#b-neem,#b-midden button').textContent]`), ["Fillem's Cinema", 'Neem plaats']);   // deze Chrome kan de zaal niet tekenen (geen WebGL2): dan komt de gewone speler
  gelijk('hetzelfde menu, en deze pagina licht op', [await A.ev(knoppen), await A.ev(nu)], [alle, "Fillem's Cinema"]); gelijk('het menu verspringt niet', await A.ev(plekken), waar);
  await A.ev('window.__zelfde=1'); await klik(A, '.tabs [aria-current]'); await sleep(300); gelijk('nog een klik: de film begint niet opnieuw', await A.ev('return window.__zelfde'), 1);
  await naarPagina(A, () => A.ev('history.back()').catch(() => {}), '/profiel'); await A.klaar(); await tot(A, 'de terugknop van de browser', nu, 'Profiel');
  await naarPagina(A, () => klik(A, zaal), '/bioscoopavond'); await naarPagina(A, () => klik(A, '.tabs a[href="/zoeken"]'), '/zoeken'); await A.klaar(); await tot(A, 'via het menu', nu, 'Zoeken');
  const past = `const l=$('#tabs').lastElementChild.getBoundingClientRect();return [l.height>=44,l.bottom<=innerHeight]`, dwars = height => A.doe('Emulation.setDeviceMetricsOverride', { width: 844, height, deviceScaleFactor: 1, mobile: true });
  await dwars(340); await tot(A, 'telefoon op zijn kant: alles in beeld', past, [true, true]);
  await maat(A, 'telefoon'); gelijk('op een telefoon staat hij er niet: daar is geen menu links', await A.ev(`return [getComputedStyle($('${zaal}')).display,[...document.querySelectorAll('#tabs > *')].filter(e=>e.offsetParent).length]`), ['none', 5]);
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

proef('Een schakelaar en de vink bij een lijst zijn ook op een groot scherm te zien', 'laptop', async ({ A }) => {
  const naar = naam => naarScherm({ A }, SCHERMEN.find(s => s[0] === naam));
  // een schakelaar staat nu alleen in het quizbeheer; hier gaat het om de opmaak
  await naar('profiel-lijsten'); klopt('de schakelaar heeft een vlak', await A.ev(`$('#v-profiel').insertAdjacentHTML('beforeend','<label class="switch" id="proef"><input type="checkbox"><span class="sw"></span></label>');const k=getComputedStyle($('#proef .sw')).backgroundColor;$('#proef').remove();return k`) !== 'rgba(0, 0, 0, 0)');
  await naar('lijst-kiezen'); await klik(A, '#panel [data-ltog]'); await sleep(400);
  klopt('de vink staat er, in de accentkleur', await A.ev(`const v=$('#panel [data-ltog][aria-pressed="true"] svg'),k=e=>getComputedStyle(e).color;return v.getBoundingClientRect().width>20&&k(v)!==k($('#panel .lkkop h2'))`));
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
  await A.ev(`(await import('/src/core/sheets.js')).show({k:'settings'});$('#panel .lang').style.minHeight='1600px'`); await sleep(500);   // de lijst zelf past hier in beeld
  const y = await A.ev(`const p=$('#panel');p.scrollTop=1e6;await w(100);return Math.round(p.scrollTop)`); klopt('Instellingen, helemaal onderaan', y > 100);
  await A.ev(`(await import('/src/core/sheets.js')).show({k:'lbStart'})`); await tot(A, 'ook dan schuift de pagina erachter geen regel op', STAPEL, ['settings lbStart', true, y, false]);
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

proef('Aanpassen met de muis: pijl omlaag rolt de pagina en je cijfer blijft. Met het toetsenbord sta je meteen op de sterren', 'laptop', async ({ A }) => {
  const id = idVan(10), cijfer = `return [Math.round($('#srow').getAttribute('aria-valuenow')*20),store.films.get('m${id}').rating]`, r = await A.ev(`await open(${id});return store.films.get('m${id}').rating`);
  await klik(A, '#panel [data-kb-pas]'); await tot(A, 'de invoer heeft de focus, en dat zie je niet', `const a=document.activeElement;return [a.className,getComputedStyle(a).outlineStyle]`, ['finvoer', 'none']);
  const y = await A.ev(`return $('#panel').scrollTop`); for (let i = 0; i < 3; i++) await toets(A, 'ArrowDown'); await sleep(400);
  klopt('de pagina rolt', await A.ev(`return $('#panel').scrollTop`) > y); gelijk('je cijfer blijft', await A.ev(cijfer), [r, r]);
  await klik(A, '#panel .fklaar [data-act="kbDicht"]'); await tot(A, 'dicht', `return !$('#srow')`, true); await klik(A, '#panel #fknop button'); await sleep(300); await klik(A, '#panel [data-act="menuReview"]'); await tot(A, 'via het menu: ook niet op de sterren', `return document.activeElement.className`, 'finvoer'); await klik(A, '#panel .fklaar [data-act="kbDicht"]');
  await A.ev(`$('#panel [data-kb-pas]').focus()`); await toets(A, 'Enter'); await tot(A, 'met Enter: op de sterren', `return document.activeElement.id`, 'srow'); await toets(A, 'ArrowLeft'); await sleep(900); gelijk('en daar doen de pijltjes het', await A.ev(cijfer), [r - 10, r - 10]);
});

proef('Het venster smaller of breder maken terwijl je typt (of je tablet draaien): je tekst en de cursor blijven staan', 'laptop', async ({ A }) => {
  const breed = width => A.doe('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile: false }).then(() => sleep(400)), id = idVan(10), weg = `for(let i=0;i<5&&!$('#sheet').hidden;i++){(await import('/src/core/sheets.js')).closeSheet();await w(400)}`;
  for (const [wat, openen, sel] of [['een nieuwe lijst', `await sheet({k:'lmake',id:${id}})`, '#ln'], ['een lijst hernoemen', `await sheet({k:'lijstNaam',lid:store.lists.all()[0].id})`, '#ln'],
    ['een review', `await open(${id});click('#panel [data-kb-pas]')`, '#rev'], ['een eigen film', `await sheet({k:'add',titel:'Alien'})`, '#nt'], ['een nieuw gesprek', `await sheet({k:'nieuwGesprek'})`, '#panel input[type="search"]']]) {
    await breed(690); await A.ev(`${openen};await w(200);const e=$('${sel}');e.focus();e.value='Mijn getypte tekst';e.dispatchEvent(new Event('input',{bubbles:true}));e.setSelectionRange(4,4)`);
    for (const maat of [720, 1110, 690]) { await breed(maat); gelijk(`${wat}, ${maat} breed`, await A.ev(`const e=$('${sel}');return [e?.value,document.activeElement===e,e?.selectionStart,e?.selectionEnd]`), ['Mijn getypte tekst', true, 4, 4]) }
    await A.ev(weg);
  }
});

/** Ontdek: [bij welk huis sta je, bij welk huis brandt het licht] */
const HUIS = `return ['.huis','.lamp'].map(k=>[...document.querySelectorAll('#v-ontdek '+k)].findIndex(e=>k==='.huis'?!e.hidden:e.classList.contains('aan')))`;
const bijHuis = async (t, wat, i) => { await tot(t, wat, HUIS, [i, i]); await t.ev(`const s=$('#v-ontdek .straat');for(let i=0,was=-1;i<30&&was!==s.scrollLeft;i++){was=s.scrollLeft;await w(90)}`) };   // en de straat staat weer stil
const ONTDEK = '#tabs [data-tab="ontdek"]:not(.merk)';
/** De filmstraat staat uit (flags.filmhuizen), maar moet het blijven doen. */
const naarStraat = async t => { await t.ev(`(await import('/src/flags.js')).flags.filmhuizen=true;(await import('/src/core/shell.js')).markStale('ontdek')`); await klik(t, ONTDEK); await bijHuis(t, 'de straat, bij huis 1', 1) };
/** Rollen met een muiswiel of trackpad, met de muis op de straat. */
const rolStraat = async (t, deltaX, deltaY = 0) => { const [x, y] = await t.ev(`const r=$('#v-ontdek .straat').getBoundingClientRect();return [r.left+r.width/2,Math.min(innerHeight-20,r.top+200)]`); await muis(t, 'mouseWheel', x, y, { deltaX, deltaY }); await sleep(450) };

proef('Ontdek: elk huis, de pijlen en het programma brengen je naar de goede deur, en de rest van de pagina blijft staan', 'laptop', async ({ A }) => {
  await naarStraat(A); const plekken = `const a=$('#v-ontdek').getBoundingClientRect().top;return ['.pijlen','.mkagenda'].map(k=>Math.round($('#v-ontdek '+k).getBoundingClientRect().top-a))`, voor = await A.ev(plekken);
  for (const i of [0, 1, 2, 3, 4, 5, 6]) { await klik(A, `[data-straat="${i}"]`); await bijHuis(A, `huis ${i}`, i); gelijk(`bij huis ${i} staan de pijlen en het programma op hun plek`, await A.ev(plekken), voor) }
  gelijk('de laatste deur: verder kan niet', await A.ev(`return $('[data-straat-stap="1"]').getAttribute('aria-disabled')`), 'true'); await klik(A, '[data-straat-stap="-1"]'); await bijHuis(A, 'een deur terug', 5);
  await klik(A, '[data-agenda-huis="2"]'); await bijHuis(A, 'uit het programma', 2); await sleep(400); klopt('de straat is in beeld', await A.ev(`const r=$('#v-ontdek .straat').getBoundingClientRect();return r.top>=-2&&r.top<innerHeight/2`));
});

proef('Ontdek met het toetsenbord: met Tab langs de deuren blijft het licht waar het was, Enter kiest', 'laptop', async ({ A }) => {
  await naarStraat(A); await A.ev(`$('#v-ontdek .foto').focus()`); const hier = `return document.activeElement.dataset.straat??null`;
  for (const i of [0, 1, 2, 3, 4, 5]) { await toets(A, 'Tab'); await sleep(150); gelijk('Tab', await A.ev(hier), String(i)); gelijk('nog steeds bij huis 1', await A.ev(HUIS), [1, 1]) }
  klopt('de deur is in beeld', await A.ev(`const r=document.activeElement.getBoundingClientRect();return r.left>=$('#v-ontdek').getBoundingClientRect().left-1&&r.right<=innerWidth+1`)); await toets(A, 'Enter'); await bijHuis(A, 'Enter: naar huis 5', 5);
});

proef('Ontdek met een trackpad: een tikje of naar beneden rollen kiest niets, doorrollen brengt je langs elk huis', 'laptop', async ({ A }) => {
  await naarStraat(A); await rolStraat(A, 0, 240); klopt('de pagina rolt', await A.ev(`return $('#scroller').scrollTop>100`)); gelijk('naar beneden: zelfde huis', await A.ev(HUIS), [1, 1]);
  await rolStraat(A, 30); gelijk('een tikje opzij: zelfde huis', await A.ev(HUIS), [1, 1]); const langs = new Set([1]);
  for (let i = 0; i < 14; i++) { await rolStraat(A, 80); langs.add((await A.ev(HUIS))[0]) } gelijk('langs alle deuren', [...langs], [1, 2, 3, 4, 5, 6]); await rolStraat(A, -3000); await bijHuis(A, 'helemaal terug', 0);
});

for (const m of ['laptop', 'telefoon']) proef(`Ontdek op een ${m}: komen er filmgegevens binnen terwijl je langs de straat loopt, dan blijft hij staan`, m, async ({ A }) => {
  const opnieuw = `(await import('/src/core/shell.js')).render();await w(120)`, rol = `return Math.round($('#v-ontdek .straat').scrollLeft)`; await naarStraat(A);
  for (const px of [40, 90, 260]) {
    await A.ev(`const s=$('#v-ontdek .straat');s.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));s.scrollLeft+=${px};await w(200)`); const voor = await A.ev(rol), huis = await A.ev(HUIS); await A.ev(opnieuw);
    gelijk(`${px} punten verder: zelfde plek en zelfde huis`, [await A.ev(rol), await A.ev(HUIS)], [voor, huis]);
  }
});

proef('Ontdek op een heel breed scherm: de straat staat in het midden, en elke deur doet het', 'groot', async ({ A }) => {
  await naarStraat(A); await klik(A, '[data-straat="2"]'); await bijHuis(A, 'huis 2', 2); await sleep(700); await rolStraat(A, 100); klopt('naar rechts rollen: nooit naar links', (await A.ev(HUIS))[0] >= 2);
  await A.doe('Emulation.setDeviceMetricsOverride', { width: 2560, height: 1300, deviceScaleFactor: 1, mobile: false }); await sleep(400);
  gelijk('in het midden, niets te rollen', await A.ev(`const s=$('#v-ontdek .straat'),d=s.firstElementChild.getBoundingClientRect(),r=s.getBoundingClientRect();return [Math.abs((d.left-r.left)-(r.right-d.right))<2,s.scrollWidth<=s.clientWidth]`), [true, true]);
  for (const i of [6, 0]) { await klik(A, `[data-straat="${i}"]`); await bijHuis(A, `huis ${i}`, i) }
});

proef('Ontdek: maak je het venster breder of smaller, dan blijf je bij hetzelfde huis', 'laptop', async ({ A }) => {
  await naarStraat(A); await klik(A, '[data-agenda-huis="5"]'); await bijHuis(A, 'huis 5', 5); await sleep(700);
  for (const width of [1110, 1690, 1180, 1500]) { await A.doe('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false }); await sleep(350); gelijk(`op ${width} breed`, await A.ev(HUIS), [5, 5]);
    klopt(`de deur is op ${width} in beeld`, await A.ev(`const r=$('[data-straat="5"]').getBoundingClientRect();return r.left>=$('#v-ontdek').getBoundingClientRect().left-60&&r.right<=innerWidth+1`)) }
});

proef('Ontdek: de kleurbanen staan in rijen van één en twee, een baan klapt onder de hele rij open, en Kijklijst en open banen blijven na een andere tab', 'laptop', async ({ A }) => {
  /** per rij: hoeveel banen, en of ze samen van rand tot rand lopen */
  const rijen = `const r=new Map,b=$('#main').getBoundingClientRect();for(const l of document.querySelectorAll('#v-ontdek .baan')){const q=l.getBoundingClientRect(),y=Math.round(q.top);r.set(y,[...(r.get(y)||[]),q])}return [...r.values()].map(k=>[k.length,Math.abs(k[0].left-b.left)<2&&Math.abs(k.at(-1).right-b.right)<18])`;
  const R = [...Array(4).fill([[1, true], [2, true]]).flat(), [1, true]];
  /** welke banen open zijn, en of wat eronder staat de hele breedte vult */
  const open = `return [...document.querySelectorAll('#v-ontdek .baanmeer:not([hidden])')].map(e=>[e.id,e.getBoundingClientRect().width>=$('#v-ontdek .mkbanen ul').getBoundingClientRect().width-1])`, past = `return [...document.querySelectorAll('#v-ontdek .baan h3')].filter(h=>h.scrollWidth>h.clientWidth+1).map(h=>h.textContent)`;
  await klik(A, ONTDEK); await tot(A, 'rijen van één en twee', rijen, R); gelijk('geen straat', await A.ev(`return !!$('#v-ontdek .straat,#v-ontdek .huizen')`), false); gelijk('elke naam past', await A.ev(past), []);
  await klik(A, '[data-baan="bo"]'); await tot(A, 'open', open, [['baan-bo', true]]); await klik(A, '#baan-bo [data-gezicht="opa"]'); await tot(A, 'wie is dit', `return $('#baan-bo .mkwie b').textContent`, 'Wim Tan');
  await klik(A, '[data-baan="selma"]'); await tot(A, 'twee rijen open', open, [['baan-bo', true], ['baan-selma', true]]); await klik(A, '[data-baan="ravi"]'); await tot(A, 'naast elkaar: de buur gaat dicht', open, [['baan-bo', true], ['baan-ravi', true]]);
  const knop = '#v-ontdek [data-mk-kijk="lift"]', aan = `return $('${knop}').getAttribute('aria-pressed')`; await klik(A, knop); await tot(A, 'op je kijklijst', aan, 'true');
  await klik(A, '#tabs [data-tab="browse"]'); await klik(A, ONTDEK); await tot(A, 'nog steeds', aan, 'true'); await tot(A, 'nog open', open, [['baan-bo', true], ['baan-ravi', true]]); await maat(A, 'tablet'); await tot(A, 'tablet: dezelfde rijen', rijen, R); gelijk('ook daar past elke naam', await A.ev(past), []);
  await maat(A, 'telefoon'); await tot(A, 'telefoon: onder elkaar', rijen, Array(13).fill([1, true])); gelijk('en op een telefoon', await A.ev(past), []);
});

proef('Ontdek: van een laptop naar een telefoon en terug krijg je steeds het goede titelbeeld', 'laptop', async ({ A }) => {
  const beeld = bak => `const f=$('${bak} .foto'),r=f.getBoundingClientRect();return [!!f.querySelector('.fotozegt'),/groot/.test(f.querySelector('img:last-of-type').src),getComputedStyle(f.querySelector('br')).display!=='none',Math.abs(r.height/r.width-580/390)<.01]`;
  await klik(A, ONTDEK); await tot(A, 'laptop: breed beeld met citaat', beeld('#v-ontdek'), [true, true, false, false]); await maat(A, 'telefoon'); await tot(A, 'telefoon: staande foto', beeld('#v-ontdek'), [false, false, true, true]);
  await klik(A, '#v-ontdek .foto'); await tot(A, 'de makerpagina op een telefoon', beeld('#panel'), [false, false, true, true]); await maat(A, 'tablet'); await tot(A, 'op een tablet', beeld('#panel'), [false, true, false, false]);
  await toets(A, 'Escape'); await tot(A, 'en Ontdek erachter ook', `return $('#sheet').hidden`, true); await tot(A, 'tablet: breed beeld', beeld('#v-ontdek'), [true, true, false, false]);
});

/** Profiel: [welk onderdeel, waar de kop begint, waar hij ophoudt, waar de foto ophoudt, hoe ver het scherm gerold is] */
const KOP = `const r=s=>$(s).getBoundingClientRect(),b=r('.pbalk');return [$('.ptabs [aria-selected="true"]').dataset.cv,...[b.top,b.bottom,r('.pbeeld').bottom,$('#scroller').scrollTop].map(Math.round)]`;
/** Een foto van alleen de kop: schuift er iets achter langs en je ziet dat, dan is hij anders. */
async function kopFoto(t) { const [x, y, width, height] = await t.ev(`const b=$('.pbalk').getBoundingClientRect();return [b.left,b.top,b.width,b.height]`); return (await t.doe('Page.captureScreenshot', { format: 'png', clip: { x, y, width, height, scale: 1 } })).data }
/** Net zo, maar pas als alles stilstaat: het vakje onder de knop die je koos schuift eerst nog (ui/beweeg). */
async function kopStil(t) { let oud = await kopFoto(t); for (let i = 0; i < 25; i++) { await sleep(120); const nu = await kopFoto(t); if (nu === oud) break; oud = nu } return oud }
proef('Profiel: de kop staat bovenaan en is dicht, en de foto begint er precies onder', 'laptop', async ({ A }) => {
  const rol = y => A.ev(`$('#scroller').scrollTop=${y};await w(200)`);
  await klik(A, '#tabs [data-tab="profiel"]:not(.merk)'); await tot(A, 'kop en foto', KOP, ['profiel', 0, 88, 408, 0]); gelijk('de foto begint waar de kop ophoudt', await A.ev(`return Math.round($('.pbeeld').getBoundingClientRect().top)`), 88);
  await klik(A, '.ptabs [data-cv="films"]'); await tot(A, 'een klik op een knop: niets verspringt', KOP, ['films', 0, 88, 408, 0]); await A.ev(`document.activeElement.blur();await w(100)`); const leeg = await kopStil(A);
  await rol(700); await tot(A, 'gerold: de kop blijft staan', KOP, ['films', 0, 88, -292, 700]); klopt('er schijnt geen film door de kop heen', await kopFoto(A) === leeg);
  await klik(A, '.ptabs [data-cv="dagboek"]'); await tot(A, 'een ander onderdeel begint onder de kop', KOP, ['dagboek', 0, 88, 88, 320]); await klik(A, '.ptabs [data-cv="films"]'); await tot(A, 'en terug sta je waar je was', KOP, ['films', 0, 88, -292, 700]);
});
proef('Profiel op een telefoon: je foto, je zin, je favorieten en je vier recentste films staan er meteen helemaal op', 'telefoon', async ({ A }) => {
  await A.ev(`click('#tabs [data-tab="profiel"]:not(.merk)');await tot(()=>$('.pfav'))`);
  for (const [width, height, top, bottom] of [[390, 844, 47, 34], [320, 568, 20, 0], [375, 667, 20, 0], [402, 874, 62, 34], [430, 932, 59, 34], [440, 956, 62, 34]]) {   // echte iPhones, met hun statusbalk en de streep onderin
    await A.doe('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true }); await A.doe('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom, left: 0, right: 0 } }); await sleep(250);
    const [over, foto, volgorde] = await A.ev(`const r=s=>$(s).getBoundingClientRect(),l=['.pbalk','.mijfoto','.mijzin','.pvier h2','.pvier .pfav','.plaatst h2','.plaatst .pfav','#tabs'].map(r);return [Math.round(r('#tabs').top-r('.plaatst .pfav').bottom),Math.round(r('.pbeeld').bottom-r('.pbalk').bottom),l.every((x,i)=>!i||x.top>=l[i-1].bottom-1)]`);
    klopt(`${width} bij ${height}: je recentste films staan net boven de tabbalk`, over >= 0 && over < 40, over); klopt(`${width} bij ${height}: er is genoeg te zien van de foto`, foto >= 120, foto); klopt(`${width} bij ${height}: alles onder elkaar`, volgorde);
    gelijk(`${width} bij ${height}: vier films, de koppen even groot, en je profielfoto ligt voor de filmfoto`, await A.ev(`const m=$('.mijfoto').getBoundingClientRect();return [document.querySelectorAll('.plaatst .affk').length,getComputedStyle($('.plaatst h2')).fontSize===getComputedStyle($('.pvier h2')).fontSize,!!document.elementFromPoint(m.left+m.width/2,m.top+m.height/2)?.closest('.mijfoto')]`), [4, true, true]);
  }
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
    const f = o.A.fouten.filter(x => !/Sync mislukt|offline|Failed to fetch|AuthRetryable|De zaal kan hier niet/i.test(x)); if (f.length) throw new Error('fouten in de console: ' + f.slice(0, 3).join(' | '));
    console.log(`goed    ${p.naam} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
  } catch (e) { mis++; console.log(`MIS     ${p.naam}\n        ${e.message}` + (o?.A.fouten.length ? `\n        console: ${o.A.fouten.slice(0, 3).join(' | ')}` : '')) }
  if (o) await o.weg();
}
await Promise.all(Array.from({ length: +optie('samen', 4) }, async () => { while (rij.length) await doe(rij.shift()) }));
console.log(`\n${mis ? mis + ' proef/proeven mis.' : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
await sluit(); process.exit(mis ? 1 : 0);
