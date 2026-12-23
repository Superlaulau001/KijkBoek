// Adressen en de terugknop in WebKit, de motor van Safari (docs/plan-website.md, stap 2).
// node tools/rooktest/webkit/adressen.mjs <url van een dev-server>     duurt ongeveer 20 seconden; heeft Xcode nodig (swiftc). Exit 1 als er iets mis is.
// Zonder account en zonder netwerk naar buiten. Alle situaties, ook met inloggen, staan in ../adressen.mjs (Chrome).
import { maakProef } from './draai.mjs';

const [url] = process.argv.slice(2); if (!url) { console.log('Gebruik: node tools/rooktest/webkit/adressen.mjs http://localhost:5173/'); process.exit(1) }
const { s, draai } = maakProef(url), A = (naam, code, uitkomst) => s('A', naam, code, uitkomst);
const VENSTERS = `const m=await import('${new URL('src/core/sheets.js', url)}');`, MAKER = `__kb.navigate('persoon',{id:6384,naam:'Keanu'});await w(450);`;
/** [adres, titel, open vensters, staat er echt een venster] */
const WAAR = `await w(450);${VENSTERS}return [location.pathname,document.title,m.stapel().map(d=>d.k+':'+(d.cur?d.cur.f.id:d.id??'')).join(' '),!$('#sheet').hidden]`;
const HOOGTE = `return Math.round($('#scroller').scrollTop)`;

A('', `for(let i=1;i<=60;i++)await store.films.put({key:'m'+i,id:i,t:'F'+i,rating:80,watch:false,logs:[{d:'2026-01-01',r:80,rev:'',at:i}],upd:i})`);
A('', `click('#tabs [data-tab="profiel"]');click('.ptabs [data-cv="films"]');await w(300);$('#scroller').scrollTop=600;await w(200)`);
A('onderdeel van een tab', WAAR, ['/profiel/films', 'Films – Fillem', '', false]);
A('', `await open(603);${MAKER}await open(604)`);
A('film, maker, film', WAAR, ['/film/604', 'Fillem', 'film:603 person:6384 film:604', true]);
A('', 'terug'); A('terug: de maker', WAAR, ['/persoon/6384', 'Keanu – Fillem', 'film:603 person:6384', true]);
A('', 'terug'); A('terug: de eerste film', WAAR, ['/film/603', 'Fillem', 'film:603', true]);
A('', 'terug'); A('terug: je films', WAAR, ['/profiel/films', 'Films – Fillem', '', false]); A('en op dezelfde hoogte', HOOGTE, 600);
A('', 'vooruit'); A('', 'vooruit'); A('vooruit werkt ook', WAAR, ['/persoon/6384', 'Keanu – Fillem', 'film:603 person:6384', true]);
A('', 'herlaad'); A('verversen: zelfde scherm, met de film eronder', WAAR, ['/persoon/6384', 'Fillem', 'film:603 person:6384', true]);
A('', `${VENSTERS}m.closeSheet()`); A('alles dicht: terug naar het begin', WAAR, ['/profiel/films', 'Films – Fillem', '', false]);
A('', `$('#scroller').scrollTop=900;await w(200)`); A('', 'herlaad'); A('verversen: zelfde hoogte', `await w(300);` + HOOGTE, 900);
A('', `click('#tabs [data-tab="browse"]');await w(80);const e=$('#q');for(const q of ['a','al','alien']){e.value=q;e.dispatchEvent(new Event('input',{bubbles:true}));await w(60)}await w(600)`);
A('zoekwoord niet in het adres', WAAR, ['/zoeken', 'Search – Fillem', '', false]); A('', 'herlaad'); A('zoekwoord na verversen', `return $('#q').value`, 'alien');
A('', 'terug'); A('terug haalt het zoekwoord weg', `await w(300);return [$('#q').value,location.pathname]`, ['', '/zoeken']);
A('', 'laad /film/550'); A('een link naar een film', WAAR, ['/film/550', 'Fillem', 'film:550', true]);
A('', `${VENSTERS}m.closeSheet()`); A('sluiten: Start', WAAR, ['/', 'Fillem', '', false]); A('', 'terug'); A('terug: weer de film', WAAR, ['/film/550', 'Fillem', 'film:550', true]);
A('', 'laad /bestaat/niet'); A('een adres dat niet bestaat', WAAR, ['/bestaat/niet', "This page doesn't exist – Fillem", 'onbekend:', true]);
// Safari weigert te veel wijzigingen achter elkaar (100 in een halve minuut): dan moet de app gewoon doorwerken
A('heel vaak achter elkaar: de app blijft werken', `${VENSTERS}m.closeSheet();await w(500);for(let i=0;i<130;i++){m.show({k:'film',cur:{...(await import('${new URL('src/features/film/logic.js', url)}')).filmState(1000+i)}});await Promise.resolve();await w(4)}await w(1200);return [m.stapel().length,!$('#sheet').hidden,$('#panel').textContent.length>20]`, [130, true, true]);
A('geen fouten', `return __fout.filter(x=>!/TMDB|Load failed|access control|Adres bijwerken mislukt/i.test(x)).slice(0,5)`, []);
draai();
