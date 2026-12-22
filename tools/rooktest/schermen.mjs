// De schermen van de app om foto's van te maken, met dezelfde namen als de ontwerpfoto's in docs/ontwerp/fotos:
// node tools/rooktest/probeer.mjs http://localhost:5173/ backups/kijkboek-backup-2026-12-09.json tools/rooktest/schermen.mjs --foto="Claude outputs/foto"
// Alleen bepaalde schermen: zet er ALLEEN=film,profiel voor. Het inlogscherm: ALLEEN=inloggen, met --inlogscherm. Verandert een scherm of een knop, pas dan hier de stap aan.
const tab = (id, ms = 1500) => `__kb.navigate('tab',{id:'${id}'});await w(${ms});return $('#v-${id}').children.length`;
const alle = [
  ['start', tab('zoek', 3000)],
  ['ontdek', tab('ontdek', 3000)],
  ['zoeken', tab('browse', 2500)],
  ['zoeken-resultaten', `const q=$('#q');q.value='an';q.dispatchEvent(new Event('input',{bubbles:true}));await w(3000);return txt($('#res')).length`],
  ['-zoekveld-leeg', `const q=$('#q');q.value='';q.dispatchEvent(new Event('input',{bubbles:true}));await w(400)`],
  ['vrienden-activiteiten', tab('sociaal')],
  ['profiel', tab('profiel')],
  ['profiel-dagboek', `__kb.navigate('tab',{id:'profiel'});await w(300);click('.ptabs [data-cv="dagboek"]');$('#scroller').scrollTop=0;await w(2000);return 1`],
  ['profiel-films', `__kb.navigate('tab',{id:'profiel'});await w(300);click('.ptabs [data-cv="films"]');$('#scroller').scrollTop=0;await w(2000);return 1`],
  ['profiel-lijsten', `__kb.navigate('tab',{id:'profiel'});await w(300);click('.ptabs [data-cv="lijsten"]');$('#scroller').scrollTop=0;await w(2000);return 1`],
  ['profiel-kijk', `__kb.navigate('tab',{id:'profiel'});await w(300);click('.ptabs [data-cv="kijk"]');$('#scroller').scrollTop=0;await w(2000);return 1`],
  ['profiel-cijfers', `__kb.navigate('tab',{id:'profiel'});await w(300);click('.ptabs [data-cv="cijfers"]');$('#scroller').scrollTop=0;await w(2000);return 1`],
  ['film', `__kb.navigate('film',{id:550});await w(4000);return !$('#sheet').hidden`],
  ['film-invoer', `click('#panel [data-act=seen]');await w(900);return !!$('#srow')`],
  ['instellingen', `click('#sheet .scrim');await w(600);__kb.navigate('tab',{id:'profiel'});await w(600);click('#v-profiel [data-act=settings]');await w(1500);return !$('#sheet').hidden`],
  ['snelraten', `click('#sheet .scrim');await w(600);__kb.navigate('tab',{id:'ontdek'});await w(800);click('[data-act=swipe]');await w(4000);return !$('#swipe').hidden`],
  ['inloggen', `return txt(document.body).slice(0,80)`],
];
const alleen = (process.env.ALLEEN || '').split(',').filter(Boolean);
export default alle.filter(([n]) => alleen.length ? alleen.includes(n.replace(/^-/, '')) : n !== 'inloggen');
