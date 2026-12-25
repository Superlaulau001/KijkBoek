// De proeven van quizbeheer.mjs: elk scherm van het quizbeheer, in elke stand, met een foto. Eén proef is {naam, fn(o), server()}. In fn is o.A het
// tabblad en o.wereld.makers de nagebootste server (test/hulp/nepquizbeheer.js).
import { ams } from '../../test/hulp/nepquizbeheer.js';
import { TEKST, VRAGEN, quizWereld } from './quizbeheer-wereld.mjs';

// ---------- wat je in de pagina doet ----------
export const tik = zoek => `click('${zoek}');`, act = naam => tik(`[data-act="${naam}"]`), even = ms => `await w(${ms});`;
export const zie = zoek => `await tot(()=>$('${zoek}'));`, weg = zoek => `await tot(()=>!$('${zoek}'));`, zieAct = naam => zie(`[data-act="${naam}"]`);
/** Een knop met 'Tik nogmaals': tikken, nadenken, nog eens tikken. */
const zeker = naam => act(naam) + even(700) + act(naam);
export const vul = (zoek, waarde) => `{const e=$('${zoek}');e.focus();e.value=${JSON.stringify(waarde)};e.dispatchEvent(new Event('input',{bubbles:true}))}`;
const tel = (zoek, n) => `await tot(()=>document.querySelectorAll('${zoek}').length${n});`;
/** De zoveelste knop van een lijst. */
const nummer = (zoek, i) => `document.querySelectorAll('${zoek}')[${i}].click();`;
/** Iets halverwege het scherm zetten. Niet met scrollIntoView: dat schuift op de laptop de hele pagina mee, en dat doet een gewone lezer nooit. */
export const midden = zoek => `{const r=$('${zoek}').getBoundingClientRect();$('#panel').scrollTop+=r.top+r.height/2-innerHeight/2}${even(200)}`;
const boven = `$('#panel').scrollTop=0;${even(300)}`;
const TERUG = tik('.kopbalk [data-act="back"]') + even(500), DICHT = `(await import('/src/core/sheets.js')).closeSheet();${even(400)}`;
const VORIG = `(await import('/src/core/sheets.js')).back();${even(500)}`;

/** De tekst zoals hij uit een chat komt, met een paar fouten: een te lang antwoord, een antwoord dat ontbreekt, een film die er niet bij hoort, en een
 *  regel ertussen. */
const KAPOT = 'Hier zijn de 15 vragen voor deze week:\n\n' + TEKST.replace('C: Bo Hendriks', 'C: Een maker van wie niemand de naam nog precies weet')
  .replace('A: Een maand\n', '').replace('Film: Kamer zonder nummer\nBron', 'Film: Maanpost\nBron').replace(/^([A-D]): /gm, '- $1) ') + '\n\nVeel plezier woensdag!';
const LOS = TEKST.split('\n\n');
/** Vraag 3 en 5 nog eens, als vraag 16 en 17: de ene gaat over hetzelfde, van de andere begint de vraag anders. */
const extra = n => LOS[n - 14].replace(/^Vraag \d+: Wat/, `Vraag ${n}: Zeg eens, wat`).replace(/^Vraag \d+:/, `Vraag ${n}:`);
/** Zestien vragen waar nummer 4 ontbreekt. */
const TEVEEL = [...LOS.filter((_, i) => i !== 3), extra(16), extra(17)].join('\n\n');

/** Een verzonnen kaartje als png: → een Blob in b. n = het hoeveelste. */
export const KAART = `const c=document.createElement('canvas');c.width=1179;c.height=2556;const x=c.getContext('2d');
  const vlak=(kleur,...r)=>{x.fillStyle=kleur;x.fillRect(...r)},zet=(s,font,...p)=>{x.font=font;x.fillText(s,...p)};
  vlak('#fff',0,0,1179,2556);vlak('#7a1f33',0,0,1179,520);x.fillStyle='#fff';zet('Filmhuis De Hoek','600 84px sans-serif',90,300);
  x.fillStyle='#111';zet('Maanpost','600 96px sans-serif',90,720);zet('vrijdag 29 januari, 20.15','56px sans-serif',90,830);
  zet('Zaal 2, rij 5, stoel '+(7+n),'56px sans-serif',90,920);let z=11+n;
  for(let i=0;i<29;i++)for(let j=0;j<29;j++){z=(z*1103515245+12345)%2147483648;const hoek=(i<7&&j<7)||(i<7&&j>21)||(i>21&&j<7),p=i%22,q=j%22;
    if(hoek?(p%6===0||q%6===0||(p>1&&p<5&&q>1&&q<5)):z>1073741824)x.fillRect(180+j*28,1160+i*28,28,28)}
  const b=await new Promise(r=>c.toBlob(r,'image/png'));`;
const kiesBeelden = n => `const dt=new DataTransfer();for(let n=0;n<${n};n++){${KAART}dt.items.add(new File([b],'kaart'+n+'.png',{type:'image/png'}))}
  const el=$('#qb-beeld');el.files=dt.files;el.dispatchEvent(new Event('change',{bubbles:true}));${tel('.qbbeelden img', '>=' + n)}${even(500)}`;

/** De momenten van een week, met wat er dan al klaarstaat. */
const MOMENTEN = [
  ['open', '2027-01-17', '15:10', { vragen: 13, aantal: 9 }], ['maandag', '2027-01-18', '13:00', { films: 4, vragen: 0 }], ['klaar', '2027-01-20', '18:30', {}],
  ['bezig', '2027-01-20', '20:01', {}], ['nakijken', '2027-01-20', '21:15', {}], ['geenvragen', '2027-01-20', '19:10', { vragen: 9 }],
  ['teweinig', '2027-01-18', '09:00', { aantal: 3 }]
];
const KEUS = {
  nl: 'Film: Maanpost\nAls dat niet lukt: De goudvis zwijgt\nBioscoop: Filmhuis De Hoek, Utrecht\nDag: Vrijdag 29 januari\nWanneer: ’s Avonds',
  en: 'Film: Maanpost\nIf that does not work: De goudvis zwijgt\nCinema: Filmhuis De Hoek, Utrecht\nDay: Friday, January 29\nWhen: In the evening'
};

/** → [{naam, fn, server}]. kijk(o, naam, {heel, past}) maakt een foto en kijkt of alles past; gelijk en tot vergelijken. */
export function maakProeven({ kijk, gelijk, tot, taal }) {
  const proeven = [], proef = (naam, server, fn) => proeven.push({ naam, fn, server });
  // ---------- ergens komen ----------
  const open = o => o.A.ev(`await sheet({k:'settings'});${zieAct('qbOpen')}${act('qbOpen')}${zie('.qbkop')}${even(400)}`);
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
  const films = o => o.A.ev(tik('[data-qb-films]') + tel('.qbfilms button', '>10') + even(700));
  const vragen = o => o.A.ev(tik('[data-qb-vragen]') + zie('[data-qb-plak]') + even(500));
  const alleVragen = s => { s.deze.vragen = VRAGEN.map((v, i) => ({ nr: i + 1, geschrapt: false, ...v })) };

  // ---------- het overzicht ----------
  proef('Overzicht: in Instellingen, en op elk moment van de week', () => quizWereld('2027-01-16', '10:00', { films: 3, vragen: 0 }), async o => {
    const { A } = o, s = o.wereld.makers;
    await A.ev(`await sheet({k:'settings'});${zieAct('qbOpen')}${even(500)}${midden('[data-act="qbOpen"]')}`); await kijk(o, 'blok', { past: false });
    await open(o); await kijk(o, 'overzicht-zaterdag', { heel: true });
    await A.ev(act('qbOverslaan') + act('qbOud') + even(200)); await kijk(o, 'overzicht-open', { heel: true });
    const dan = async (naam, dag, tijd, heel = false) => { await straks(o, dag, tijd); await open(o); await kijk(o, 'overzicht-' + naam, { heel }) };
    s.erbij(s.deze, [['sanne', 'Sanne de Wit'], ['bo', 'Bo Tan'], ['kim', 'Kim']]); await dan('open', '2027-01-17', '15:10');
    s.erbij(s.deze, [['pim', 'Pim', .9], ['noor', 'Noor', .8], ['daan', 'Daan', .7]]); await dan('maandag', '2027-01-18', '13:00');
    alleVragen(s); await dan('bezig', '2027-01-20', '20:01'); await dan('nakijken', '2027-01-20', '21:15'); await dan('uitslag', '2027-01-21', '12:20', true);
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
    await straks(o, '2027-01-17', '15:10'); await week(o, 'zonder-open'); await straks(o, '2027-01-17', '15:10'); await open(o); await kijk(o, 'overzicht-zonder');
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
    const { A } = o, s = o.wereld.makers; s.deze.deelnemers.forEach(d => { d.antwoorden = d.antwoorden.slice(0, 5) });   // na vraag 5 lag de server eruit
    await week(o); await A.ev(tik('[data-qb-tijd]') + zie('#qb-dag') + even(500)); await kijk(o, 'verzetten-opnieuw');
    await A.ev(zeker('qbVerzet') + weg('#qb-dag') + even(500)); await kijk(o, 'nieuw-week', { heel: true });
    gelijk('zes vragen gezien', s.deze.vragen.filter(v => v.geschrapt).length, 6); await vragen(o); await kijk(o, 'nieuw-vragen', { heel: true });
    await A.ev(plakken(LOS[0].replace(/^.*\n/, 'Vraag 1: Wie kocht het eerste kaartje in Nachtbus 88?\n')) + act('qbNeemOver') + zie('.qblijst') + even(700));
    await kijk(o, 'nieuw-een'); gelijk('de server houdt de oude tot alles er is', s.deze.vragen.filter(v => v.geschrapt).length, 6);
    await A.ev(DICHT); await open(o); await kijk(o, 'overzicht-nieuw'); await A.ev(DICHT); await week(o); await vragen(o);
    await A.ev(plakken(TEKST.replaceAll('?', ' ook alweer?')) + zeker('qbNeemOver') + zie('.qblijst') + even(700)); await kijk(o, 'nieuw-klaar');
    gelijk('vijftien nieuwe', [s.deze.vragen.length, s.deze.vragen.filter(v => v.geschrapt).length], [15, 0]);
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

  // ---------- vragen ----------
  const plakken = tekst => tik('[data-qb-plak]') + zie('#qb-tekst') + even(400) + vul('#qb-tekst', tekst) + zie('.qbvb') + even(400);
  const TERUG_VRAGEN = TERUG + zie('.qblijst');
  const vraag = (i, veld = '#qb-vraag') => tik(`[data-qb-vraag$="/${i}"]`) + zie(veld) + even(500);
  proef('Vragen plakken', () => quizWereld('2027-01-16', '10:00', { films: 5, vragen: 0 }), async o => {
    const { A } = o; await week(o); await vragen(o); await kijk(o, 'vragen-leeg');
    await A.ev(tik('[data-qb-plak]') + zie('#qb-tekst') + even(500)); await kijk(o, 'plak-leeg');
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
  proef('Vragen: ergens anders veranderd, een fout, en het laatste uur', () => quizWereld('2027-01-18', '10:00'), async o => {
    const { A } = o, s = o.wereld.makers, bewerk = (i, tekst) => vraag(i) + vul('#qb-vraag', tekst) + even(2700); await week(o); await vragen(o);
    s.stuk = () => 'voor'; await A.ev(bewerk(1, 'Wat is er zo vreemd aan de kermis?') + midden('#qb-staat')); await kijk(o, 'vraag-fout');
    await A.ev(TERUG_VRAGEN); await kijk(o, 'vragen-fout');
    s.stuk = null; await A.ev(act('qbBewaar') + weg('[data-act="qbBewaar"]') + even(300));
    gelijk('alsnog bewaard', s.deze.vragen[1].vraag, 'Wat is er zo vreemd aan de kermis?');
    s.deze.vragen[2] = { ...s.deze.vragen[2], vraag: 'Op de laptop veranderd?' };
    await A.ev(bewerk(4, 'Wat telt de nieuwe portier?') + midden('#qb-staat')); await kijk(o, 'vraag-anders'); await A.ev(TERUG_VRAGEN);
    await kijk(o, 'vragen-anders');
    await A.ev(act('qbNieuwste') + even(200)); await kijk(o, 'vragen-nieuwste'); await A.ev(zeker('qbHoud') + weg('[data-act="qbHoud"]') + even(300));
    gelijk('wat hier stond', [s.deze.vragen[2].vraag === 'Op de laptop veranderd?', s.deze.vragen[4].vraag], [false, 'Wat telt de nieuwe portier?']);
    await straks(o, '2027-01-20', '19:20'); await week(o); await vragen(o);
    await A.ev(vraag(5) + midden('[data-act="qbVraagWeg"]') + act('qbVraagWeg') + even(200)); await kijk(o, 'vraag-weg');
    await A.ev(`${even(600)}${act('qbVraagWeg')}await tot(()=>$('.qblijst')&&/15/.test($('.qbkop p')?.textContent||''));${even(300)}`);
    await kijk(o, 'vragen-laatste-uur'); gelijk('de server houdt ze alle vijftien', s.deze.vragen.length, 15);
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

  // ---------- na de quiz ----------
  proef('Nakijken: een speler, een vraag, en uitsluiten', () => quizWereld('2027-01-20', '21:15'), async o => {
    const { A } = o, s = o.wereld.makers; await week(o); await A.ev(tik('[data-qb-spelers]') + even(700)); await kijk(o, 'spelers', { heel: true });
    await A.ev(TERUG + nummer('[data-qb-speler]', 4) + even(700)); await kijk(o, 'speler');
    await A.ev(act('qbUitsluiten') + even(300)); await kijk(o, 'speler-reden'); await A.ev(act('qbUitsluiten') + even(200)); await kijk(o, 'speler-leeg');
    await A.ev(vul('#qb-reden', 'Je speelde met twee accounts.') + act('qbUitsluiten') + zieAct('qbTerugzetten') + even(300)); await kijk(o, 'speler-uit');
    gelijk('uitgesloten', s.deze.deelnemers.filter(d => d.reden).length, 1);
    await A.ev(act('qbTerugzetten') + zieAct('qbUitsluiten') + VORIG + nummer('[data-qb-nakijk]', 6) + even(700)); await kijk(o, 'nakijk');
    await A.ev(act('qbSchrap') + even(500)); await kijk(o, 'nakijk-geschrapt'); gelijk('geschrapt', s.deze.vragen[6].geschrapt, true);
    await A.ev(VORIG + midden('[data-qb-nakijk$="/7"]')); await kijk(o, 'nakijken-geschrapt');
    // iedereen haakte af vóór de laatste vraag
    s.deze.deelnemers.forEach(d => { d.antwoorden = d.antwoorden.filter(a => a.nr < 15) }); await kijkWeer(o);
    await A.ev(midden('[data-qb-nakijk$="/15"]')); await kijk(o, 'nakijken-niemand');
    await A.ev(tik('[data-qb-nakijk$="/15"]') + even(700)); await kijk(o, 'nakijk-niemand');
  });
  /** De week van vorige week, waar het om de prijs gaat. Een kaartje dat de app ophaalt, ziet eruit als een echt kaartje. */
  async function vorigeWeek(o) {
    const s = o.wereld.makers, body = await o.A.ev(`const n=0;${KAART}return btoa([...new Uint8Array(await b.arrayBuffer())].map(x=>String.fromCharCode(x)).join(''))`);
    s.plaat = { type: 'image/png', body }; await open(o); await openWeek(o, s.vorige, '.qbgesprek');
  }
  proef('Prijs: de winnaar koos, kaartjes kiezen en sturen', () => quizWereld('2027-01-15', '10:00', { vorige: 'ingevuld' }), async o => {
    const { A } = o, s = o.wereld.makers, klembord = () => A.ev('return window.klembord'); await vorigeWeek(o); await kijk(o, 'prijs-ingevuld', { heel: true });
    await A.ev("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.klembord=t}}})");
    await A.ev(tik('[data-qb-kopie="film"]') + even(300));
    gelijk('gekopieerd', await klembord(), 'Maanpost'); await kijk(o, 'prijs-gekopieerd');
    await A.ev(act('qbKopieAlles') + even(100)); gelijk('alles gekopieerd', await klembord(), KEUS[taal]);
    await A.ev(kiesBeelden(2) + midden('.qbbeelden') + even(300)); await kijk(o, 'prijs-gekozen'); await A.ev(act('qbStuurBeelden') + even(200));
    await kijk(o, 'prijs-zeker');
    s.stuk = naam => (naam === 'quiz_stuur' ? 'voor' : null); await A.ev(even(600) + act('qbStuurBeelden') + zie('.poort-fout') + even(200));
    await kijk(o, 'prijs-fout');
    gelijk('de plaatjes staan al in de bak', Object.keys(s.bak).length, 2); s.stuk = null;
    await A.ev(act('qbStuurBeelden') + zieAct('qbAndere') + even(900) + boven); await kijk(o, 'prijs-gestuurd', { heel: true });
    gelijk('elk plaatje één keer', [s.huidige(s.vorige).beelden.length, Object.keys(s.bak).length, s.mails.filter(m => m[0] === 'kaartjes').length], [2, 2, 1]);
  });
  proef('Prijs: praten met de winnaar, en opnieuw laten invullen', () => quizWereld('2027-01-15', '10:00', { vorige: 'schreef' }), async o => {
    const { A } = o; await open(o); await kijk(o, 'overzicht-schreef'); await vorigeWeek(o); await kijk(o, 'prijs-schreef', { heel: true });
    const bericht = 'Hoi! Ja hoor, zaterdag kan ook.\nIk zet het kaartje weer open, dan kun je de dag veranderen.';
    await A.ev(vul('[data-qb-antwoord]', bericht) + even(200) + midden('.ginvoer')); await kijk(o, 'prijs-typen');
    await A.ev(tik('[data-qb-stuur]') + tel('.gb.jij', '===2') + even(400) + midden('.ginvoer')); await kijk(o, 'prijs-antwoord');
    gelijk('het vak is leeg', await A.ev(`return $('[data-qb-antwoord]').value`), ''); await A.ev(act('qbHeropen') + even(200)); await kijk(o, 'prijs-heropen');
    await A.ev(even(600) + act('qbHeropen') + weg('[data-act="qbHeropen"]') + boven); await kijk(o, 'prijs-open');
    await A.ev(act('qbAndere') + even(200) + midden('[data-act="qbAndere"]')); await kijk(o, 'prijs-toch');
  });
  proef('Prijs: niet gereageerd, dus door naar de volgende', () => quizWereld('2027-01-22', '09:00', { vorige: 'stil' }), async o => {
    const { A } = o; await open(o); await kijk(o, 'overzicht-stil'); await vorigeWeek(o); await kijk(o, 'prijs-stil', { heel: true });
    await A.ev(act('qbGeefDoor') + even(200)); await kijk(o, 'prijs-doorgeven');
    await A.ev(even(600) + act('qbGeefDoor') + zie('[data-qb-eerder]') + boven); await kijk(o, 'prijs-doorgegeven', { heel: true });
    gelijk('twee prijzen', o.wereld.makers.vorige.prijzen.map(p => p.vervallen), [false, true]);
  });
  proef('Prijs: toch meer tijd voor de winnaar', () => quizWereld('2027-01-22', '09:00', { vorige: 'stil' }), async o => {
    const { A } = o; await vorigeWeek(o); await A.ev(midden('[data-act="qbHeropen"]') + act('qbHeropen') + even(200)); await kijk(o, 'tijd-zeker');
    await A.ev(even(600) + act('qbHeropen') + weg('[data-act="qbHeropen"]') + boven); await kijk(o, 'tijd-open', { heel: true });
  });
  proef('Prijs: de winnaar heeft geen account meer', () => quizWereld('2027-01-15', '11:00', { vorige: 'ingevuld' }), async o => {
    const s = o.wereld.makers, wie = s.huidige(s.vorige).wie; s.accountWeg(s.vorige, wie); await open(o); await kijk(o, 'overzicht-weg');
    await openWeek(o, s.vorige, '[data-act="qbGeefDoor"]'); await kijk(o, 'weg-week');
    s.vorige.verstuurd = true; await kijkWeer(o); await kijk(o, 'weg-verstuurd');
    gelijk('niets meer door te geven', await o.A.ev(`return !!$('[data-act="qbGeefDoor"]')`), false);
  });
  proef('Prijs: de winnaar uitsluiten, en wie er dan nog over is', () => quizWereld('2027-01-21', '12:20'), async o => {
    const { A } = o, s = o.wereld.makers; await week(o, 'week-uitslag', { heel: true });
    await A.ev(tik('[data-qb-speler]') + even(700) + act('qbUitsluiten') + even(200) + vul('#qb-reden', 'Je speelde met twee accounts.'));
    await kijk(o, 'speler-winnaar');
    await A.ev(act('qbUitsluiten') + zieAct('qbTerugzetten') + even(300)); await kijk(o, 'speler-winnaar-uit');
    await A.ev(VORIG); await kijk(o, 'prijs-eruit', { heel: true }); s.deze.deelnemers.forEach(d => { d.reden ||= 'Speelde vals.' });
    await kijkWeer(o); await kijk(o, 'prijs-niemand');
  });
  proef('Prijs: een week zonder winnaar, en een van lang geleden', () => quizWereld('2027-01-20', '21:15'), async o => {
    const s = o.wereld.makers; s.deze.deelnemers.forEach(d => d.antwoorden.forEach(a => { a.raak = false }));
    await straks(o, '2027-01-21', '12:20'); await week(o, 'week-geen-winnaar', { heel: true });
    await straks(o, '2027-02-25', '10:00'); await open(o); await o.A.ev(act('qbOud') + even(200) + midden('[data-act="qbOud"]'));
    await kijk(o, 'overzicht-oud'); await openWeek(o, s.deze, '.kopbalk .konder'); await kijk(o, 'week-oud', { heel: true });
  });
  return proeven;
}
