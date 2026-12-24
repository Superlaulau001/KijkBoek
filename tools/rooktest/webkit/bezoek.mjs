// Rondkijken zonder account in WebKit, de motor van Safari (core/bezoek.js, features/bezoek).
// node tools/rooktest/webkit/bezoek.mjs <url van een dev-server>     duurt ongeveer 15 seconden; heeft Xcode nodig (swiftc). Exit 1 als er iets mis is.
// Zonder netwerk naar buiten: TMDB is hier één verzonnen film. Alle situaties, ook met inloggen, staan in ../bezoek.mjs (Chrome).
import { maakProef } from './draai.mjs';

const [url] = process.argv.slice(2); if (!url) { console.log('Gebruik: node tools/rooktest/webkit/bezoek.mjs http://localhost:5173/'); process.exit(1) }
// accounts aan en nog niemand ingelogd; TMDB antwoordt met een film die niet bestaat
const extra = `;localStorage.setItem('kb-vlaggen',JSON.stringify({at:0,rijen:[{naam:'ontdekBekend',aan:false}]}));
{const dicht=window.fetch,film={id:603,title:'Baan vier',release_date:'2025-05-01',runtime:104,overview:'Een zwemster van zeventig.',genres:[],vote_count:9,credits:{cast:[],crew:[]},translations:{translations:[]},videos:{results:[]},images:{posters:[],backdrops:[]},external_ids:{},'watch/providers':{results:{}},release_dates:{results:[]},recommendations:{results:[]},keywords:{keywords:[]}};
window.fetch=(v,...r)=>{const u=new URL(v?.url||v,location.href);if(!u.hostname.endsWith('themoviedb.org'))return dicht(v,...r);return Promise.resolve(new Response(JSON.stringify(u.pathname.endsWith('/movie/603')?film:{page:1,results:[],total_pages:1,total_results:0,genres:[]}),{headers:{'content-type':'application/json'}}))}}`;
const { s, draai } = maakProef(url, { extra }), A = (naam, code, uitkomst) => s('A', naam, code, uitkomst), B = (naam, code, uitkomst) => s('B', naam, code, uitkomst);
const VENSTERS = `const m=await import('${new URL('src/core/sheets.js', url)}');`;
/** [adres, open vensters, staat het inlogscherm ervoor] */
const WAAR = `await w(450);${VENSTERS}return [location.pathname,m.stapel().map(d=>d.k+':'+(d.cur?d.cur.f.id:d.wat||'')).join(' '),!$('#poort').hidden]`;
const VRAAG = `await tot(()=>$('#panel #fknop button'));await w(400);await openMenu();await w(300);click('#panel [data-act="gezien"]');`, FILM = ['/film/603', 'film:603', false], MENU = ['/film/603', 'film:603 filmMenu:603', false];

A('je begint op de welkomstpagina, en daar kun je rondkijken', `await tot(()=>$('#poort .welkom')&&!$('#intro'));return [!!$('#poort [data-poort="registreren"]'),!!$('#poort [data-poort="inloggen"]'),!!$('#poort [data-act="rondkijken"]')]`, [true, true, true]);
A('', `click('#poort [data-act="rondkijken"]')`); A('je staat op Start, met een knop om in te loggen', `await w(450);return [location.pathname,$('#poort').hidden,!$('#v-zoek').hidden,!!$('[data-naar-poort="inloggen"]')]`, ['/', true, true, true]);
A('', 'herlaad'); A('na verversen kijk je nog steeds rond', `await tot(()=>!$('#intro'));` + WAAR, ['/', '', false]);
A('', `await open(603);` + VRAAG); A('de film gezien: eerst de vraag om een account', WAAR, ['/film/603', 'film:603 filmMenu:603 accountNodig:cijfer', false]);
A('', 'terug'); A('terug: de vraag is weg en het menu staat er nog', WAAR, MENU); A('', 'terug'); A('nog een keer terug: de film', WAAR, FILM);
A('', VRAAG + `await w(400);click('#panel [data-act="close"]')`); A('Niet nu: de film staat er nog', WAAR, FILM);
A('', VRAAG + `await w(400);click('#panel [data-naar-poort="registreren"]')`); A('Account maken', `await tot(()=>$('[name=leeftijd16]'));return !$('#poort').hidden`, true);
A('', 'terug'); A('terug: weer in het menu van de film', WAAR, MENU);
A('er is niets op het toestel bewaard', `return [store.films.all().length,!!localStorage.getItem('kb-account')]`, [0, false]);
B('', 'laad /profiel'); B('een ander tabblad op Profiel: de uitleg staat op de plek zelf', `await tot(()=>$('#v-profiel .bznodig'));return [location.pathname,$('#poort').hidden,$('#v-profiel h2').textContent.length>10,!!$('#v-profiel [data-naar-poort="registreren"]')]`, ['/profiel', true, true, true]);
for (const wie of [A, B]) wie('geen fouten in tabblad ' + (wie === A ? 'A' : 'B'), `return __fout.filter(x=>!/TMDB|Load failed|access control/i.test(x)).slice(0,5)`, []);
draai();
