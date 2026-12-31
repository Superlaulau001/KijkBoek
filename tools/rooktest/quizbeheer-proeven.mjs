// De proeven van quizbeheer.mjs: elk scherm van het quizbeheer, in elke stand, met een foto. Eén proef is {naam, fn(o), server()}. In fn is o.A het
// tabblad en o.wereld.makers de nagebootste server (test/hulp/nepquizbeheer.js). Hier alles tot en met de quiz; daarna gaat het verder in
// quizbeheer-prijs.mjs.
import { ams } from '../../test/hulp/nepquizbeheer.js';
import { TEKST, VRAGEN, filmNr, quizWereld } from './quizbeheer-wereld.mjs';

// ---------- wat je in de pagina doet ----------
export const tik = zoek => `click('${zoek}');`, act = naam => tik(`[data-act="${naam}"]`), even = ms => `await w(${ms});`;
export const zie = zoek => `await tot(()=>$('${zoek}'));`, weg = zoek => `await tot(()=>!$('${zoek}'));`, zieAct = naam => zie(`[data-act="${naam}"]`);
/** Een knop met 'Tik nogmaals': tikken, nadenken, nog eens tikken. */
export const zeker = naam => act(naam) + even(700) + act(naam);
export const vul = (zoek, waarde) => `{const e=$('${zoek}');e.focus();e.value=${JSON.stringify(waarde)};e.dispatchEvent(new Event('input',{bubbles:true}))}`;
export const tel = (zoek, n) => `await tot(()=>document.querySelectorAll('${zoek}').length${n});`;
/** De zoveelste knop van een lijst. */
export const nummer = (zoek, i) => `document.querySelectorAll('${zoek}')[${i}].click();`;
/** Iets halverwege het scherm zetten. Niet met scrollIntoView: dat schuift op de laptop de hele pagina mee, en dat doet een gewone lezer nooit. */
export const midden = zoek => `{const r=$('${zoek}').getBoundingClientRect();$('#panel').scrollTop+=r.top+r.height/2-innerHeight/2}${even(200)}`;
export const boven = `$('#panel').scrollTop=0;${even(300)}`;
export const TERUG = tik('.kopbalk [data-act="back"]') + even(500), DICHT = `(await import('/src/core/sheets.js')).closeSheet();${even(400)}`;
export const VORIG = `(await import('/src/core/sheets.js')).back();${even(500)}`;

/** Wat gekopieerd wordt, komt in window.klembord. */
export const KLEMBORD = "Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.klembord=t}}});";

/** Hoe je ergens komt: {open, week, openWeek, kijkWeer, straks}. */
export function wegen({ kijk }) {
  const open = o => o.A.ev(`await sheet({k:'instelling',id:'beheer'});${zieAct('qbOpen')}${act('qbOpen')}${zie('.qbkop')}${even(400)}`);
  /** Een week openen vanuit het overzicht. */
  async function week(o, naam, opties) {
    await open(o); await o.A.ev(`${tik(`[data-qb-week="${o.wereld.makers.deze.id}"]`)}await tot(()=>$('#qb-genre')||$('.kopbalk .konder'));${even(500)}`);
    if (naam) await kijk(o, naam, opties);
  }
  /** De week van q openen, waar je ook bent. */
  const openWeek = (o, q, wacht) => o.A.ev(`(await import('/src/features/quizbeheer/week-actions.js')).openWeek('quizWeek','${q.id}');${zie(wacht)}${even(700)}`);
  /** De server veranderde buiten de app om: opnieuw laten kijken. */
  const kijkWeer = o => o.A.ev(`await (await import('/src/features/quizbeheer/doen.js')).ververs();${even(500)}`);
  /** Een ander moment: de klok van de server vooruit, en de app opnieuw laten kijken. */
  async function straks(o, dag, tijd) { o.wereld.makers.klok(dag, tijd); await o.A.ev(DICHT) }
  return { open, week, openWeek, kijkWeer, straks };
}

/** De tekst zoals hij uit een chat komt, met een paar fouten: een te lang antwoord, een antwoord dat ontbreekt, een film die er niet bij hoort, en een
 *  regel ertussen. */
const KAPOT = 'Hier zijn de 15 vragen voor deze week:\n\n' + TEKST.replace('C: Bo Hendriks', 'C: Een maker van wie niemand de naam nog precies weet')
  .replace('A: Een maand\n', '').replace('Film: Kamer zonder nummer\nBron', 'Film: Maanpost\nBron').replace(/^([A-D]): /gm, '- $1) ') + '\n\nVeel plezier woensdag!';
const LOS = TEKST.split('\n\n');
/** Vraag 3 en 5 nog eens, als vraag 16 en 17: de ene gaat over hetzelfde, van de andere begint de vraag anders. */
const extra = n => LOS[n - 14].replace(/^Vraag \d+: Wat/, `Vraag ${n}: Zeg eens, wat`).replace(/^Vraag \d+:/, `Vraag ${n}:`);
/** Zestien vragen waar nummer 4 ontbreekt. */
const TEVEEL = [...LOS.filter((_, i) => i !== 3), extra(16), extra(17)].join('\n\n');

/** De momenten van een week, met wat er dan al klaarstaat. */
const MOMENTEN = [
  ['open', '2027-01-17', '15:10', { vragen: 13, aantal: 9 }], ['maandag', '2027-01-18', '13:00', { films: 4, vragen: 0 }], ['klaar', '2027-01-20', '18:30', {}],
  ['bezig', '2027-01-20', '20:01', {}], ['nakijken', '2027-01-20', '21:15', {}], ['geenvragen', '2027-01-20', '19:10', { vragen: 9 }],
  ['teweinig', '2027-01-18', '09:00', { aantal: 3 }]
];

/** → [{naam, fn, server}]. kijk(o, naam, {heel, past}) maakt een foto en kijkt of alles past; gelijk en tot vergelijken. */
export function maakProeven({ kijk, gelijk, tot }) {
  const proeven = [], proef = (naam, server, fn) => proeven.push({ naam, fn, server }), { open, week, openWeek, kijkWeer, straks } = wegen({ kijk });
  const films = o => o.A.ev(tik('[data-qb-films]') + tel('.qbfilms button', '>10') + even(700));
  const vragen = o => o.A.ev(tik('[data-qb-vragen]') + zie('[data-qb-plak]') + even(500));
  const alleVragen = s => { s.deze.vragen = VRAGEN.map((v, i) => ({ nr: i + 1, geschrapt: false, ...v })) };

  // ---------- het overzicht ----------
  proef('Overzicht: in Instellingen, en op elk moment van de week', () => quizWereld('2027-01-16', '10:00', { films: 3, vragen: 0 }), async o => {
    const { A } = o, s = o.wereld.makers;
    await A.ev(`await sheet({k:'instelling',id:'beheer'});${zieAct('qbOpen')}${even(500)}${midden('[data-act="qbOpen"]')}`); await kijk(o, 'blok', { past: false });
    await open(o); await kijk(o, 'overzicht-zaterdag', { heel: true });
    await A.ev(act('qbOverslaan') + act('qbOud') + even(200)); await kijk(o, 'overzicht-open', { heel: true });
    const dan = async (naam, dag, tijd, heel = false) => { await straks(o, dag, tijd); await open(o); await kijk(o, 'overzicht-' + naam, { heel }) };
    s.erbij(s.deze, [['sanne', 'Sanne de Wit'], ['bo', 'Bo Tan'], ['kim', 'Kim']]); await dan('open', '2027-01-17', '15:10');
    s.erbij(s.deze, [['pim', 'Pim', .9], ['noor', 'Noor', .8], ['daan', 'Daan', .7]]); await dan('maandag', '2027-01-18', '13:00');
    alleVragen(s); await dan('bezig', '2027-01-20', '20:01'); await dan('nakijken', '2027-01-20', '21:15'); await dan('uitslag', '2027-01-21', '12:20', true);
  });
  const schreef = () => { const s = quizWereld('2027-01-20', '18:20', { vragen: 13 }); s.schrijf(s.vorige, 'Dank je wel, tot vrijdag!'); return s };
  proef('Overzicht: een bericht, terwijl de vragen er over veertig minuten moeten staan', schreef, async o => {
    await o.A.ev(`await sheet({k:'instelling',id:'beheer'});${zieAct('qbOpen')}${even(500)}${midden('[data-act="qbOpen"]')}`);
    await kijk(o, 'blok-deadline', { past: false });
    await open(o); await kijk(o, 'overzicht-deadline');
  });
  proef('Overzicht: de quiz staat uit, en een fout', () => quizWereld('2027-01-16', '10:00', { uit: true }), async o => {
    const { A } = o, s = o.wereld.makers; await open(o); await kijk(o, 'overzicht-uit');
    await A.ev(tik('#qb-aan') + tel('.qbrij', '>5') + even(300)); await kijk(o, 'overzicht-aan', { heel: true });
    gelijk('de quiz is aan', [s.aan, s.weken.length], [true, 5]);
    s.stuk = () => 'voor'; await A.ev(TERUG + act('qbOpen') + zie('.poort-fout') + even(300)); await kijk(o, 'overzicht-fout');
    await openWeek(o, s.weken[0], '.qbmislukt'); await kijk(o, 'week-fout');
  });

  // ---------- de week ----------
  proef('Week: van klaarzetten tot nakijken', () => quizWereld('2027-01-16', '10:00', { films: 3, vragen: 0 }), async o => {
    const { A } = o, s = o.wereld.makers; await week(o, 'week-straks', { heel: true });
    await A.ev(act('qbAf') + even(100)); await kijk(o, 'week-overslaan', { heel: true });
    await A.ev(even(600) + act('qbAf') + zieAct('qbDoor') + even(300)); await kijk(o, 'week-overgeslagen');
    const { start_op, uitslag_op, sluit_op } = s.vorige;   // de week ervoor loopt een keer uit tot dinsdag
    Object.assign(s.vorige, { start_op: ams('2027-01-18', '20:00'), uitslag_op: ams('2027-01-19', '12:00'), sluit_op: ams('2027-01-19', '23:59') });
    await kijkWeer(o); await kijk(o, 'week-botst'); Object.assign(s.vorige, { start_op, uitslag_op, sluit_op }); await kijkWeer(o);
    await A.ev(act('qbDoor') + zieAct('qbAf') + even(300)); gelijk('gaat weer door', s.deze.afgezegd_om, null);
    await A.ev(`$('#qb-genre').value='western';$('#qb-genre').dispatchEvent(new Event('change',{bubbles:true}))`);
    await tot(A, 'het genre', `return $('.kopbalk h1').textContent`, 'Western'); gelijk('het genre op de server', s.deze.genre, 'western');
  });
  proef('Een week zonder kaartjes', () => quizWereld('2027-01-16', '10:00'), async o => {
    const { A } = o, s = o.wereld.makers, zet = tik('#qb-kaartjes') + even(500); await week(o, 'zonder-aan');
    s.stuk = () => 'voor'; await A.ev(zet); await kijk(o, 'zonder-fout'); gelijk('nog wel kaartjes', s.deze.kaartjes, true);
    s.stuk = null; await A.ev(zet); await kijk(o, 'zonder-uit'); gelijk('geen kaartjes', s.deze.kaartjes, false);
    s.erbij(s.deze, [['noor', 'Noor Aydin', .8], ['sanne', 'Sanne de Wit', .7], ['kim', 'Kim', .6], ['pim', 'Pim', .5], ['daan', 'Daan', .4]]);
    await straks(o, '2027-01-17', '15:10'); await week(o, 'zonder-open'); await straks(o, '2027-01-17', '15:10'); await open(o);
    await kijk(o, 'overzicht-zonder');
    await straks(o, '2027-01-21', '12:20'); await week(o, 'zonder-uitslag', { heel: true }); await straks(o, '2027-01-25', '10:00'); await open(o);
    await A.ev(act('qbOud') + even(200) + midden('[data-act="qbOud"]')); await kijk(o, 'overzicht-zonder-oud');
  });
  for (const [naam, dag, tijd, meer] of MOMENTEN) proef('Week ' + naam, () => quizWereld(dag, tijd, meer), o => week(o, 'week-' + naam, { heel: true }));

  proef('Verzetten', () => quizWereld('2027-01-18', '09:00', { vragen: 0 }), async o => {
    const { A } = o, s = o.wereld.makers; await week(o); await A.ev(tik('[data-qb-tijd]') + zie('#qb-dag') + even(500)); await kijk(o, 'verzetten');
    await A.ev(vul('#qb-dag', '2027-01-17') + even(100)); await kijk(o, 'verzetten-kan-niet');
    await A.ev(vul('#qb-dag', '2027-01-21') + vul('#qb-uur', '21:00') + even(100) + act('qbVerzet') + even(150)); await kijk(o, 'verzetten-zeker');
    await A.ev(even(600) + act('qbVerzet') + weg('#qb-dag') + even(500)); await kijk(o, 'verzet', { heel: true });
    gelijk('verzet', new Date(s.deze.start_op).toISOString(), '2027-01-21T20:00:00.000Z');
  });
  proef('Verzetten: waarom iets niet kan', () => quizWereld('2027-01-17', '15:10', { vragen: 9 }), async o => {
    const { A } = o, venster = () => A.ev(tik('[data-qb-tijd]') + zie('#qb-dag') + even(500));
    const kies = async (naam, dag, uur) => { await A.ev(vul('#qb-dag', dag) + vul('#qb-uur', uur) + even(100)); await kijk(o, 'verzetten-' + naam) };
    await week(o); await venster(); await kies('dicht', '2027-01-17', '22:00'); await kies('films', '2027-01-18', '11:00');
    await kies('botst', '2027-01-24', '20:00'); await kies('leeg', '', '');
    await straks(o, '2027-01-18', '13:00'); await week(o); await venster(); await kies('vragen', '2027-01-18', '13:30');
  });
  proef('Verzetten: een quiz die al liep, en dan nieuwe vragen', () => quizWereld('2027-01-20', '21:15'), async o => {
    const { A } = o, s = o.wereld.makers; s.deze.deelnemers.forEach(d => { d.antwoorden = d.antwoorden.slice(0, 5) });
    s.deze.vragen.forEach(v => { v.gezien = v.nr <= 6 });   // na vraag 5 lag de server eruit, en vraag 6 was al in beeld
    await week(o); await A.ev(tik('[data-qb-tijd]') + zie('#qb-dag') + even(500)); await kijk(o, 'verzetten-opnieuw');
    await A.ev(zeker('qbVerzet') + weg('#qb-dag') + even(500)); await kijk(o, 'nieuw-week', { heel: true });
    gelijk('zes vragen gezien', s.deze.vragen.filter(v => v.geschrapt).length, 6); await vragen(o); await kijk(o, 'nieuw-vragen', { heel: true });
    await A.ev(plakken(LOS[0].replace(/^.*\n/, 'Vraag 1: Wie kocht het eerste kaartje in Nachtbus 88?\n')) + act('qbNeemOver') + zie('.qblijst') + even(700));
    await kijk(o, 'nieuw-een'); gelijk('de server houdt de oude tot alles er is', s.deze.vragen.filter(v => v.geschrapt).length, 6);
    await A.ev(DICHT); await open(o); await kijk(o, 'overzicht-nieuw'); await A.ev(DICHT); await week(o); await vragen(o);
    await A.ev(plakken(TEKST.replaceAll('?', ' ook alweer?')) + zeker('qbNeemOver') + zie('.qblijst') + even(700)); await kijk(o, 'nieuw-klaar');
    gelijk('vijftien nieuwe', [s.deze.vragen.length, s.deze.vragen.filter(v => v.geschrapt).length], [15, 0]);
  });

  proef('Afgezegd om 19.00, en toch nog op tijd', () => quizWereld('2027-01-20', '19:10', { vragen: 9 }), async o => {
    const { A } = o, s = o.wereld.makers; await A.ev(`await sheet({k:'instelling',id:'beheer'});${zieAct('qbOpen')}${even(500)}${midden('[data-act="qbOpen"]')}`);
    await kijk(o, 'redden-blok', { past: false }); await open(o); await kijk(o, 'redden-overzicht'); await vragen(o); await kijk(o, 'redden-vragen');
    await A.ev(plakken(TEKST) + zeker('qbNeemOver') + zie('.qblijst') + even(700)); await kijk(o, 'redden-klaar');
    gelijk('nog steeds afgezegd', s.deze.afgezegd_om, 'geen-vragen');
    await A.ev(act('qbDoor') + weg('[data-act="qbDoor"]') + even(500)); await kijk(o, 'redden-door'); gelijk('hij gaat door', s.deze.afgezegd_om, null);
  });

  // ---------- films ----------
  const VAK = '#qb-vakken [data-film]', EERSTE = tik('#qb-vakken button');
  proef('Films kiezen', () => quizWereld('2027-01-16', '10:00', { films: 3, vragen: 0 }), async o => {
    const { A } = o, s = o.wereld.makers; await week(o); await films(o); await kijk(o, 'films', { heel: true });
    await A.ev(`${vul('#qb-zoek', 'perron')}await tot(()=>[...document.querySelectorAll('.qbzoek .vo')].some(x=>/Perron/.test(x.textContent)));${even(500)}`);
    await kijk(o, 'films-zoeken');
    await A.ev(`[...document.querySelectorAll('.qbzoek button')].find(b=>/Perron 5a/.test(b.textContent)).click();${tel(VAK, '===4')}${even(500)}`);
    gelijk('op de server', s.deze.films.length, 4);
    await A.ev(vul('#qb-zoek', '') + even(300));
    await A.ev(`for(const b of [...document.querySelectorAll('.qbfilms button:not(.on)')].slice(0,5)){b.click();${even(30)}}${even(900)}`);
    await kijk(o, 'films-vol'); await tot(A, 'acht films', `return document.querySelectorAll('${VAK}').length`, 8);
    gelijk('acht op de server', s.deze.films.length, 8);
    await A.ev(EERSTE + even(500)); gelijk('een eraf', s.deze.films.length, 7);
    s.stuk = () => 'voor'; await A.ev(EERSTE + zie('#qb-filmstand .poort-fout') + even(200)); await kijk(o, 'films-fout');
    s.stuk = null; await A.ev(act('qbFilmsNog') + even(500)); gelijk('alsnog', s.deze.films.length, 6);
  });
  proef('Films: als de spelers ze al zien', () => quizWereld('2027-01-18', '13:00', { films: 6, vragen: 0 }), async o => {
    await week(o); await films(o); await kijk(o, 'films-zichtbaar');
    await o.A.ev(EERSTE + even(60) + EERSTE + even(600)); gelijk('twee eraf', o.wereld.makers.deze.films.length, 4); await kijk(o, 'films-te-weinig');
  });

  proef('Films: op een ander toestel ook gekozen, en samen past het niet', () => quizWereld('2027-01-16', '10:00', { films: 3, vragen: 0 }), async o => {
    const daar = ['Maanpost', 'Theepauze', 'Baan vier', 'Negen lepels', 'De kaasdief', 'Tante Tornado', 'De goudvis zwijgt'].map(filmNr);
    const { A } = o, s = o.wereld.makers; await week(o); await films(o); s.deze.films = daar;
    await A.ev(tik('.qbfilms button:not(.on)') + tik('.qbfilms button:not(.on)') + even(900)); await kijk(o, 'films-samen-vol');
    gelijk('dat staat er', await A.ev(`return /Acht is|Eight is/.test($('#qb-filmstand').textContent)`), true);
    gelijk('alles van het andere toestel staat er nog', [daar.every(id => s.deze.films.includes(id)), s.deze.films.length], [true, 8]);
  });
  proef('Films: het zoeken gaat mis, en geen internet', () => quizWereld('2027-01-16', '10:00', { films: 3, vragen: 0 }), async o => {
    const { A } = o, FOUT = '#qb-keuze .poort-fout', vind = tel('.qbzoek button', '>0') + even(300), s = o.wereld.makers;
    s.deze.films = [filmNr('Kermis in maart'), 9999999]; await week(o);
    s.deze.films.push(filmNr('Theepauze'));   // de ene bestaat niet meer, de andere kennen we nog niet
    await A.ev(`const echt=window.fetch,naar=u=>/tmdb/.test(String(u?.url||u));
      window.fetch=(u,...r)=>window.stuk&&naar(u)?Promise.reject(new TypeError('Failed to fetch')):echt(u,...r);window.stuk=true`);
    await kijkWeer(o); await A.ev(tik('[data-qb-films]') + zie(FOUT) + even(500)); await kijk(o, 'films-geen-lijst');
    await A.ev(vul('#qb-zoek', 'perron') + even(1500)); await kijk(o, 'films-zoekfout');
    await A.ev('window.stuk=false;' + act('qbZoekNog') + vind); await kijk(o, 'films-weer');
    await A.net(false); await A.ev(vul('#qb-zoek', 'nachtbus') + even(900)); await kijk(o, 'films-geen-net'); await A.net(true);
    await A.ev(vind); gelijk('vanzelf alsnog', await A.ev(`return /Nachtbus/.test($('.qbzoek').textContent)`), true);
  });

  // ---------- vragen ----------
  const plakken = tekst => tik('[data-qb-plak]') + zie('#qb-tekst') + even(400) + vul('#qb-tekst', tekst) + zie('.qbvb') + even(400);
  const TERUG_VRAGEN = TERUG + zie('.qblijst');
  const vraag = (i, veld = '#qb-vraag') => tik(`[data-qb-vraag$="/${i}"]`) + zie(veld) + even(500);
  proef('Vragen plakken', () => quizWereld('2027-01-16', '10:00', { films: 5, vragen: 0 }), async o => {
    const { A } = o; await week(o); await vragen(o); await kijk(o, 'vragen-leeg');
    await A.ev(tik('[data-qb-plak]') + zie('#qb-tekst') + even(500)); await kijk(o, 'plak-leeg');
    await A.ev(`${KLEMBORD}${act('qbOpdracht')}${even(300)}`); await kijk(o, 'plak-opdracht'); const er = await A.ev('return window.klembord');
    gelijk('de opdracht', [er.split('\n').length > 25, /Perron 5a|Nachtbus 88|Hotel Halfweg/.test(er)], [true, false]);
    await A.ev(`Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined});${act('qbOpdracht')}${zie('#qb-gelezen textarea')}${even(300)}`);
    await kijk(o, 'plak-opdracht-met-de-hand');
    await A.ev(vul('#qb-tekst', 'Hoi Laurens, hier zijn ze!') + zie('#qb-gelezen .poort-fout') + even(200)); await kijk(o, 'plak-niets');
    await A.ev(vul('#qb-tekst', '') + vul('#qb-tekst', KAPOT) + zie('.qbvb') + even(400)); await kijk(o, 'plak-gelezen', { heel: true });
    await A.ev(act('qbNeemOver') + zie('.qblijst') + even(700)); await kijk(o, 'vragen-deels', { heel: true });
    gelijk('dertien op de server', o.wereld.makers.deze.vragen.length, 13);
  });
  proef('Vragen bewerken', () => quizWereld('2027-01-16', '10:00', { films: 5, vragen: 0 }), async o => {
    const { A } = o, s = o.wereld.makers; await week(o); await vragen(o); await A.ev(plakken(KAPOT) + act('qbNeemOver') + zie('.qblijst') + even(700));
    await A.ev(vraag(6)); await kijk(o, 'vraag-mis', { heel: true });
    await A.ev(vul('#qb-a2', 'Een hotel met te veel kamers') + even(2600)); await kijk(o, 'vraag-goed'); gelijk('veertien', s.deze.vragen.length, 14);
    await A.ev(tik('[data-qb-goed="2"]') + tik('[data-qb-niveau="moeilijk"]') + even(100)); await kijk(o, 'vraag-ander');
    await A.ev(tik('[data-qb-goed="1"]') + tik('[data-qb-niveau="gemiddeld"]') + TERUG_VRAGEN + vraag(9) + vul('#qb-a0', 'Een maand') + TERUG_VRAGEN + even(2500));
    gelijk('vijftien', s.deze.vragen.length, 15); await kijk(o, 'vragen-klaar', { heel: true });
  });
  /** Een vraag en antwoorden die net passen: alles moet te lezen zijn zonder in een veld te schuiven. */
  const LANG = {
    vraag: 'Hoe heet de man die in de allerlaatste scène van Nachtbus 88 op de achterste bank zit en als enige niet naar buiten blijft kijken?'.slice(0, 119) + '?',
    antwoorden: ['De broer van de chauffeur uit de garage', 'Een conducteur die al jaren gestopt was', 'De schrijver van het boek over de bus', 'Een reiziger zonder een geldig kaartje']
  };
  proef('Vragen: zelf typen, tot elk veld vol is', () => quizWereld('2027-01-16', '10:00', { vragen: 0 }), async o => {
    const { A } = o, s = o.wereld.makers, vol = `return [...document.querySelectorAll('textarea[data-groei]')].filter(e=>e.scrollHeight>e.clientHeight+1).map(e=>e.id)`;
    await week(o); await vragen(o); await A.ev(vraag(0)); await kijk(o, 'typ-leeg', { heel: true });
    gelijk('niets gekozen', await A.ev(`return document.querySelectorAll('.qbletter.on').length`), 0);
    await A.ev(vul('#qb-vraag', 'Hoe heet de man die op de achterste bank zit?') + even(100)); await kijk(o, 'typ-vraag');
    await A.ev(vul('#qb-vraag', LANG.vraag) + LANG.antwoorden.map((a, i) => vul('#qb-a' + i, a)).join('') + even(200));
    await kijk(o, 'typ-lang', { heel: true });
    gelijk('alles is te lezen', await A.ev(vol), []); gelijk('nog niet bewaard', s.deze.vragen.length, 0);
    await A.ev(tik('[data-qb-goed="2"]') + even(2600)); gelijk('wel als je kiest', [s.deze.vragen.length, s.deze.vragen[0]?.goed], [1, 2]);
    await A.ev(TERUG_VRAGEN + vraag(0)); gelijk('ook als je terugkomt', await A.ev(vol), []);
    await A.ev(vul('#qb-a1', LANG.antwoorden[1] + ' met werken') + even(100)); await kijk(o, 'typ-te-lang');
    await A.ev(`$('#qb-a0').focus();$('#qb-a0').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));`);
    gelijk('Enter', await A.ev('return document.activeElement.id'), 'qb-a1');
  });
  proef('Vragen: het is acht uur en ze staan er niet', () => quizWereld('2027-01-20', '19:30', { vragen: 9 }), async o => {
    const { A } = o, s = o.wereld.makers; await week(o); await vragen(o); await A.ev(vraag(9) + vul('#qb-vraag', 'Wie kocht het eerste kaartje?') + even(700));
    s.klok('2027-01-20', '20:01'); await A.ev('document.activeElement.blur();' + even(100)); await kijkWeer(o); await kijk(o, 'vast-vraag');
    await A.ev(tik('[data-qb-tijd]') + zie('#qb-dag') + even(500) + zeker('qbVerzet') + weg('#qb-dag') + even(700)); await kijk(o, 'vast-verzet');
    gelijk('hij staat er nog', await A.ev(`return $('#qb-vraag').value`), 'Wie kocht het eerste kaartje?');
  });
  proef('Vragen: ergens anders veranderd, een fout, en het laatste uur', () => quizWereld('2027-01-18', '10:00'), async o => {
    const { A } = o, s = o.wereld.makers, bewerk = (i, tekst) => vraag(i) + vul('#qb-vraag', tekst) + even(2700); await week(o); await vragen(o);
    s.stuk = () => 'voor'; await A.ev(bewerk(1, 'Wat is er zo vreemd aan de kermis?') + midden('#qb-staat')); await kijk(o, 'vraag-fout');
    await A.ev(TERUG_VRAGEN); await kijk(o, 'vragen-fout');
    s.stuk = null; await A.ev(act('qbBewaar') + weg('[data-act="qbBewaar"]') + even(300));
    gelijk('alsnog bewaard', s.deze.vragen[1].vraag, 'Wat is er zo vreemd aan de kermis?');
    const drie = s.deze.vragen[2], antwoorden = ['Een nacht langer', ...drie.antwoorden.slice(1)];
    s.deze.vragen[2] = { ...drie, vraag: 'Hoelang blijven de gasten van Hotel Halfweg uiteindelijk?', antwoorden };
    s.deze.vragen[8] = { ...s.deze.vragen[8], antwoorden: s.deze.vragen[8].antwoorden.with(2, 'Op een schiereiland'), niveau: 'moeilijk' };
    await A.ev(bewerk(4, 'Wat telt de nieuwe portier?') + midden('#qb-staat')); await kijk(o, 'vraag-anders'); await A.ev(TERUG_VRAGEN);
    await kijk(o, 'vragen-anders');
    await A.ev(act('qbNieuwste') + even(200)); await kijk(o, 'vragen-nieuwste'); await A.ev(zeker('qbHoud') + weg('[data-act="qbHoud"]') + even(300));
    for (let i = 0; i < 40 && s.deze.vragen[4].vraag !== 'Wat telt de nieuwe portier?'; i++) await A.ev(even(100));   // tot het op de server staat
    gelijk('wat hier stond', [s.deze.vragen[2].antwoorden[0] === 'Een nacht langer', s.deze.vragen[4].vraag], [false, 'Wat telt de nieuwe portier?']);
    await straks(o, '2027-01-20', '19:20'); await week(o); await vragen(o);
    await A.ev(vraag(5) + midden('[data-act="qbVraagWeg"]') + act('qbVraagWeg') + even(200)); await kijk(o, 'vraag-weg');
    await A.ev(`${even(600)}${act('qbVraagWeg')}await tot(()=>$('.qblijst')&&/15/.test($('.qbkop p')?.textContent||''));${even(300)}`);
    await kijk(o, 'vragen-laatste-uur'); gelijk('de server houdt ze alle vijftien', s.deze.vragen.length, 15);
  });
  proef('Nog niet bewaard: de app gaat dicht, en daarna gaat alles vanzelf mee', () => quizWereld('2027-01-19', '20:00', { vragen: 0 }), async o => {
    const { A } = o, s = o.wereld.makers, daar = () => [s.deze.films.length, s.deze.vragen.length], NEE = '[data-act="uitloggen"]';
    s.stuk = naam => (naam === 'quiz_zet' ? 'voor' : null); await week(o); await films(o);
    await A.ev(tik('.qbfilms button:not(.on)') + zie('#qb-filmstand .poort-fout') + TERUG); await vragen(o);
    await A.ev(plakken(TEKST) + act('qbNeemOver') + zieAct('qbBewaar') + even(700)); await kijk(o, 'los-vragen');
    await A.ev(TERUG); await kijk(o, 'los-week', { heel: true }); await A.ev(TERUG); await kijk(o, 'los-overzicht');
    await A.ev(TERUG + midden('[data-act="qbOpen"]')); await kijk(o, 'los-blok', { past: false });
    await A.ev(`await sheet({k:'settings'});${even(400)}` + tik(NEE) + zie(NEE + '.rood') + midden(NEE)); await kijk(o, 'los-uitloggen', { past: false }); gelijk('nog niets op de server', daar(), [6, 0]);
    s.stuk = null; await A.herlaad(); for (let i = 0; i < 80 && s.deze.vragen.length < 15; i++) await A.ev(even(100));
    await A.ev(even(700)); gelijk('zonder iets te openen', [...daar(), await A.ev(`return localStorage.getItem('kb-quizvragen')`)], [7, 15, null]);
  });
  proef('Vragen: een verbetering die niet klopt', () => quizWereld('2027-01-19', '20:00'), async o => {
    const { A } = o, s = o.wereld.makers; await week(o); await vragen(o);
    await A.ev(vraag(9) + vul('#qb-a0', 'Een maand, want hij hoort pas in april te komen') + TERUG_VRAGEN + even(2600)); await kijk(o, 'mis-vragen');
    await A.ev(TERUG); await kijk(o, 'mis-week', { heel: true }); await A.ev(TERUG); await kijk(o, 'mis-overzicht');
    gelijk('de spelers houden de oude', s.deze.vragen[9].antwoorden[0], 'Een maand');
  });
  proef('Vragen: ze zelf spelen, zoals een speler ze ziet', () => quizWereld('2027-01-18', '10:00'), async o => {
    const { A } = o, s = o.wereld.makers, was = JSON.stringify(s.deze.vragen); await week(o); await vragen(o);
    await A.ev(tik('[data-qb-speel]') + `await tot(()=>$('.qspel .qvraag')?.textContent);${even(300)}`);
    gelijk('de eerste vraag, met zijn vier antwoorden', await A.ev(`return [$('.qvraag').textContent,[...document.querySelectorAll('.qantw')].map(b=>b.querySelector('span')?.textContent||b.textContent).filter(Boolean).length]`),
      [s.deze.vragen[0].vraag, 4]);
    await A.ev(`document.querySelectorAll('.qantw')[1].click();${even(300)}`); await kijk(o, 'vragen-spelen', { past: false });
    await A.ev(act('quizSluit') + weg('.qspel'));
    // alsof hij vier minuten geleden begon: dan is hij meteen klaar. 'Nog een keer' hoort deze vragen te geven, en niet de drie oefenvragen
    await A.ev(`const echt=Date.now;let eerst=true;Date.now=()=>{if(eerst&&/openLos/.test(new Error().stack)){eerst=false;return echt()-240000}return echt()};
      ${tik('[data-qb-speel]')}Date.now=echt;${zieAct('quizOefen')}${even(700)}`); await kijk(o, 'vragen-gespeeld', { past: false });
    await A.ev(act('quizOefen') + `await tot(()=>$('.qspel .qvraag')?.textContent);`); gelijk('nog een keer: dezelfde vragen', await A.ev(`return $('.qvraag').textContent`), s.deze.vragen[0].vraag);
    await A.ev(act('quizSluit') + weg('.qspel')); gelijk('je bent terug bij de vragen, en er is niets veranderd', [await A.ev(`return !!$('[data-qb-speel]')`), JSON.stringify(s.deze.vragen) === was], [true, true]);
  });
  proef('Vragen: plakken over wat er al staat', () => quizWereld('2027-01-18', '10:00'), async o => {
    const { A } = o, s = o.wereld.makers; await week(o); await vragen(o); await A.ev(plakken(TEVEEL)); await kijk(o, 'plak-teveel');
    await A.ev(act('qbNeemOver') + even(200)); await kijk(o, 'plak-vervangt'); gelijk('nog niets veranderd', s.log.filter(x => x === 'quiz_zet').length, 0);
    await A.ev(act('qbTekst') + zie('#qb-tekst') + vul('#qb-tekst', ''));
    await A.ev(vul('#qb-tekst', LOS[6].replace('Ravi Adan', 'Sam Adan')) + tel('.qbvb>li', '===1') + even(300));
    await kijk(o, 'plak-een', { heel: true }); await A.ev(zeker('qbNeemOver') + zie('.qblijst') + even(500));
    gelijk('alleen vraag 7', [s.deze.vragen[6].antwoorden[0], s.deze.vragen.length], ['Sam Adan', 15]);
  });
  return proeven;
}
