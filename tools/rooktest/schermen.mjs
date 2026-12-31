// De schermen van de app om foto's van te maken, met dezelfde namen als de ontwerpfoto's in docs/ontwerp/fotos:
// node tools/rooktest/probeer.mjs http://localhost:5173/ backups/kijkboek-backup-2026-12-09.json tools/rooktest/schermen.mjs --foto="Claude outputs/foto"
// Alleen bepaalde schermen: zet er ALLEEN=film,profiel voor. Het inlogscherm: ALLEEN=inloggen, met --inlogscherm. Verandert een scherm of een knop, pas dan hier de stap aan.
const tab = (id, ms = 1500) => `__kb.navigate('tab',{id:'${id}'});await w(${ms});return $('#v-${id}').children.length`;
const soc = d => `__kb.navigate('tab',{id:'sociaal'});await w(300);click('[data-soc="${d}"]');await w(1800);return txt($('#v-sociaal')).slice(0,300)`;
const dicht = `if(!$('#swipe').hidden)click('[data-act="swclose"]');for(let i=0;i<4&&!$('#sheet').hidden;i++){$('#sheet .scrim').click();await w(600)}`;
const alle = [
  ['start', tab('zoek', 3000)],
  // De postzegels onder de Top 10 (docs/ontwerp/start/foto): het vel, een losse zegel die nog heel is, en de vorige vellen.
  ['=start-vel', `const s=$('#scroller');s.scrollTop+=$('.vel').getBoundingClientRect().top-119;await w(2500);return txt($('.vel'))`],
  ['=start-zegel', `($('.zg.heel')||$('.zg')).click();await w(2500);return txt($('.los'))`],
  ['=start-vorige', `click('.lostekst [data-act=zegelTerug]');await w(300);click('[data-act=vorigeVellen]');await w(4000);return txt($('#panel')).slice(0,200)`],
  ['-start-vorige-dicht', `click('.kopbalk .kn');await w(900)`],
  ['ontdek', tab('ontdek', 3000)],
  ['maker', `click('.foto');await w(1200);return txt($('#panel')).slice(0,200)`],
  ['-maker-dicht', `click('.mkbalk button');await w(700)`],
  ['zoeken', tab('browse', 2500)],
  ['zoeken-resultaten', `const q=$('#q');q.value='an';q.dispatchEvent(new Event('input',{bubbles:true}));await w(3000);return txt($('#res')).length`],
  ['-zoekveld-leeg', `const q=$('#q');q.value='';q.dispatchEvent(new Event('input',{bubbles:true}));await w(400)`],
  ['vrienden-activiteiten', tab('sociaal', 2500)],
  ['vrienden-chat', soc('chat')],
  ['vrienden-groepen', soc('groepen')],
  ['vrienden-ongelezen', soc('nieuw')],
  ['vrienden-ongelezen-leeg', `for(let i=0;i<9;i++){const b=$('.vrij');if(!b)break;b.click();await w(500);click('#sheet .scrim');await w(500)}const j=$('.vverzoek .ja');if(j)j.click();await w(2600);return txt($('#v-sociaal'))`],
  ['gesprek', `__kb.navigate('tab',{id:'sociaal'});await w(300);click('[data-soc="chat"]');await w(600);click('[data-gesprek="milan"]');await w(2500);return txt($('#panel')).slice(0,300)`],
  ['gesprek-groep', `click('.kopbalk .kn');await w(700);__kb.navigate('tab',{id:'sociaal'});await w(300);click('[data-soc="chat"]');await w(600);click('[data-gesprek="zondag"]');await w(2500);return txt($('#panel')).slice(0,300)`],
  ['gesprek-leeg', `click('.kopbalk .kn');await w(700);__kb.navigate('tab',{id:'sociaal'});await w(300);click('[data-soc="chat"]');await w(600);click('.vpen');await w(300);click('.penvak [data-act=nieuwGesprek]');await w(900);click('[data-ch-met="demo-bo"]');await w(1500);return txt($('#panel')).slice(0,300)`],
  ['film-sturen', `click('[data-act=filmKiezen]');await w(2500);return txt($('#panel')).slice(0,100)`],
  ['nieuw-gesprek', `click('.kopbalk .kn');await w(700);click('.kopbalk .kn');await w(700);__kb.navigate('tab',{id:'sociaal'});await w(300);click('[data-soc="chat"]');await w(600);click('.vpen');await w(300);click('.penvak [data-act=nieuwGesprek]');await w(1500);return txt($('#panel')).slice(0,300)`],
  ['nieuw-gesprek-zoeken', `const q=$('#n-zoek');q.value='mi';q.dispatchEvent(new Event('input',{bubbles:true}));await w(500);return txt($('#n-lijst'))`],
  ['samen', `click('.kopbalk .kn');await w(700);__kb.navigate('tab',{id:'sociaal'});await w(300);click('[data-soc="act"]');await w(600);click('[data-vriend="demo-milan"]');await w(3500);return txt($('#panel')).slice(0,400)`],
  ['-samen-dicht', `click('.kopbalk .kn');await w(900)`],
  ['=groep', `__kb.navigate('tab',{id:'sociaal'});await w(300);click('[data-soc="groepen"]');await w(500);click('[data-groep="groep-club"]');await w(2500);return txt($('.gregel'))`],
  ['=groep-gerold', `$('#g-zaal').scrollTop=999;[...document.querySelectorAll('[data-stoel]')].pop().click();await w(600);return txt($('.gdoek'))`],
  ['=groep-activiteit', `$('#panel').scrollTop=700;await w(1200);return document.querySelectorAll('.gact li').length`],
  ['=groep-menu', `$('#panel').scrollTop=0;click('[data-groep-menu]');await w(700);return txt($('#panel')).slice(0,120)`],
  ['=groep-klein', `for(let i=0;i<2;i++){click('.kopbalk .kn');await w(700)}click('[data-groep="groep-zondag"]');await w(2000);return txt($('.gregel'))`],
  ['=nieuwe-groep', `click('.kopbalk .kn');await w(700);click('[data-act=nieuweGroep]');await w(500);click('[data-lid="demo-milan"]');click('[data-lid="demo-sara"]');await w(500);return $('.gmaak').getAttribute('aria-disabled')`],
  ['-nieuwe-groep-dicht', `click('.kopbalk .kn');await w(900)`],
  ['profiel', tab('profiel')],
  ['profiel-dagboek', `__kb.navigate('tab',{id:'profiel'});await w(300);click('.ptabs [data-cv="dagboek"]');$('#scroller').scrollTop=0;await w(2000);return 1`],
  ['profiel-films', `__kb.navigate('tab',{id:'profiel'});await w(300);click('.ptabs [data-cv="films"]');$('#scroller').scrollTop=0;await w(2000);return 1`],
  ['profiel-lijsten', `__kb.navigate('tab',{id:'profiel'});await w(300);click('.ptabs [data-cv="lijsten"]');$('#scroller').scrollTop=0;await w(2000);return 1`],
  ['profiel-kijk', `__kb.navigate('tab',{id:'profiel'});await w(300);click('.ptabs [data-cv="lijsten"]');await w(300);click('#v-profiel [data-act="kijklijst"]');await w(2000);return 1`],
  ['film', `__kb.navigate('film',{id:550});await w(4000);return !$('#sheet').hidden`],
  ['film-menu', `click('#panel #fknop button');await w(900);return !!$('#panel .fmenu')`],
  ['film-invoer', `click('#panel [data-act=menuReview]');await w(900);return !!$('#panel #rev')`],
  ['instellingen', `click('#sheet .scrim');await w(600);__kb.navigate('tab',{id:'profiel'});await w(600);click('#tset');await w(1500);return !$('#sheet').hidden`],
  ['snelraten', `click('#sheet .scrim');await w(600);__kb.navigate('tab',{id:'zoek'});await w(800);const b=document.createElement('button');b.dataset.act='swipe';document.body.append(b);b.click();b.remove();await w(4000);return !$('#swipe').hidden`],
  // De schermen zonder tekening (stap 12 van het plan). Elk begint zelf op zijn eigen tab.
  ['talent', `${dicht}__kb.navigate('tab',{id:'ontdek'});await w(800);click('[data-act="talent"]');await w(900);return txt($('#panel')).slice(0,200)`],
  ['zoeken-niets', `${dicht}__kb.navigate('tab',{id:'browse'});await w(500);const q=$('#q');q.value='qqqzzzxy';q.dispatchEvent(new Event('input',{bubbles:true}));await w(2500);const t=txt($('#res')).slice(0,120);return t`],
  ['zoeken-genre', `const q=$('#q');if(q&&q.value){q.value='';q.dispatchEvent(new Event('input',{bubbles:true}));await w(400)}click('[data-qg="27"]');await w(3000);return txt($('#v-browse')).slice(0,120)`],
  ['filters', `click('[data-act="fcats"]');await w(900);return txt($('#panel')).slice(0,200)`],
  ['filter-decennium', `click('[data-fcat="decade"]');await w(700);return txt($('#panel')).slice(0,200)`],
  ['film-toevoegen', `${dicht}__kb.navigate('tab',{id:'browse'});await w(400);if(!$('#tback').hidden){click('#tback');await w(500)}const q=$('#q');q.value='qqqzzzxy';q.dispatchEvent(new Event('input',{bubbles:true}));await w(2000);click('[data-act="zelftoe"]');await w(900);return txt($('#panel')).slice(0,200)`],
  ['reviews', `${dicht}__kb.navigate('film',{id:550});await w(3500);click('[data-act="reviews"]');await w(3000);return txt($('#panel')).slice(0,200)`],
  ['persoon', `${dicht}__kb.navigate('film',{id:550});await w(3500);click('#panel [data-person]');await w(3500);return txt($('#panel')).slice(0,200)`],
  ['lijst', `${dicht}__kb.navigate('tab',{id:'profiel'});await w(400);click('.ptabs [data-cv="lijsten"]');await w(900);click('#v-profiel [data-list]');await w(2000);return txt($('#panel')).slice(0,200)`],
  ['lijst-maken', `${dicht}click('.ptabs [data-cv="lijsten"]');await w(600);click('#v-profiel [data-act="lmake"]');await w(900);return txt($('#panel')).slice(0,200)`],
  ['lijst-kiezen', `${dicht}__kb.navigate('film',{id:680});await w(3000);click('#panel #fknop button');await w(800);click('#panel [data-lpick]');await w(900);return txt($('#panel')).slice(0,200)`],
  ['jaaroverzicht', `${dicht}__kb.navigate('tab',{id:'profiel'});await w(400);click('.ptabs [data-cv="profiel"]');await w(600);click('#v-profiel [data-wrapped]');await w(2000);return txt($('#panel')).slice(0,200)`],
  ['jaar-logboek', `click('#panel [data-ylog]');await w(1500);return txt($('#panel')).slice(0,200)`],
  ['beeld-kiezen', `${dicht}__kb.navigate('tab',{id:'profiel'});await w(400);click('.ptabs [data-cv="profiel"]');await w(400);click('.pnaam [data-act="mij"]');await w(900);click('[data-act="kopkeuze"]');await w(1500);return txt($('#panel')).slice(0,100)`],
  ['diensten', `${dicht}__kb.navigate('tab',{id:'profiel'});await w(400);click('#tset, #v-profiel [data-act=settings]');await w(900);click('[data-instel="diensten"]');await w(2500);return txt($('#panel')).slice(0,200)`],
  ['meting', `${dicht}__kb.navigate('tab',{id:'profiel'});await w(400);click('#tset, #v-profiel [data-act=settings]');await w(900);click('[data-instel="beheer"]');await w(700);click('[data-act="meting"]');await w(1200);return txt($('#panel')).slice(0,200)`],
  ['inloggen', `return txt(document.body).slice(0,80)`],
];
/** Alleen als je ernaar vraagt met ALLEEN: de schermen zonder tekening. */
const REST = ['talent', 'zoeken-niets', 'zoeken-genre', 'filters', 'filter-decennium', 'film-toevoegen', 'reviews', 'persoon', 'lijst', 'lijst-maken', 'lijst-kiezen', 'jaaroverzicht', 'jaar-logboek', 'beeld-kiezen', 'diensten', 'meting'];
const alleen = (process.env.ALLEEN || '').split(',').filter(Boolean);
export default alle.filter(([n]) => alleen.length ? alleen.includes(n.replace(/^[-=]/, '')) : n !== 'inloggen' && !REST.includes(n));
