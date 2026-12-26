// Meer proeven van quizbeheer.mjs, na de quiz: nakijken, uitsluiten, en alles rond de kaartjes van de winnaar.
import { DICHT, KLEMBORD, TERUG, VORIG, act, boven, even, midden, nummer, tel, tik, vul, weg, wegen, zeker, zie, zieAct } from './quizbeheer-proeven.mjs';
import { filmNr, quizWereld } from './quizbeheer-wereld.mjs';

/** Een verzonnen kaartje als png: → een Blob in b. n = het hoeveelste. */
export const KAART = `const c=document.createElement('canvas');c.width=1179;c.height=2556;const x=c.getContext('2d');
  const vlak=(kleur,...r)=>{x.fillStyle=kleur;x.fillRect(...r)},zet=(s,font,...p)=>{x.font=font;x.fillText(s,...p)};
  vlak('#fff',0,0,1179,2556);vlak('#7a1f33',0,0,1179,520);x.fillStyle='#fff';zet('Filmhuis De Hoek','600 84px sans-serif',90,300);
  x.fillStyle='#111';zet('Maanpost','600 96px sans-serif',90,720);zet('vrijdag 29 januari, 20.15','56px sans-serif',90,830);
  zet('Zaal 2, rij 5, stoel '+(7+n),'56px sans-serif',90,920);let z=11+n;
  for(let i=0;i<29;i++)for(let j=0;j<29;j++){z=(z*1103515245+12345)%2147483648;const hoek=(i<7&&j<7)||(i<7&&j>21)||(i>21&&j<7),p=i%22,q=j%22;
    if(hoek?(p%6===0||q%6===0||(p>1&&p<5&&q>1&&q<5)):z>1073741824)x.fillRect(180+j*28,1160+i*28,28,28)}
  const b=await new Promise(r=>c.toBlob(r,'image/png'));`;
export const kiesBeelden = (n, ook = '') => `const dt=new DataTransfer();for(let n=0;n<${n};n++){${KAART}dt.items.add(new File([b],'kaart'+n+'.png',{type:'image/png'}))}${ook}
  const el=$('#qb-beeld');el.files=dt.files;el.dispatchEvent(new Event('change',{bubbles:true}));${tel('.qbbeelden img', '>=' + n)}${even(500)}`;
/** Wat 'Kopieer alles' op het klembord zet. */
const KEUS = {
  nl: 'Film: Maanpost\nAls dat niet lukt: De goudvis zwijgt\nBioscoop: Filmhuis De Hoek, Utrecht\nDag: Vrijdag 29 januari\nWanneer: ’s Avonds',
  en: 'Film: Maanpost\nIf that does not work: De goudvis zwijgt\nCinema: Filmhuis De Hoek, Utrecht\nDay: Friday, January 29\nWhen: In the evening'
};

/** → [{naam, fn, server}], zoals in quizbeheer-proeven.mjs. */
export function maakPrijs({ kijk, gelijk, taal }) {
  const proeven = [], proef = (naam, server, fn) => proeven.push({ naam, fn, server }), { open, week, openWeek, kijkWeer, straks } = wegen({ kijk });
  // ---------- nakijken ----------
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

  // ---------- de kaartjes ----------
  /** De week van vorige week, waar het om de prijs gaat. Een kaartje dat de app ophaalt, ziet eruit als een echt kaartje. */
  async function vorigeWeek(o) {
    const s = o.wereld.makers, body = await o.A.ev(`const n=0;${KAART}return btoa([...new Uint8Array(await b.arrayBuffer())].map(x=>String.fromCharCode(x)).join(''))`);
    s.plaat = { type: 'image/png', body }; await open(o); await openWeek(o, s.vorige, '.qbgesprek');
  }
  proef('Prijs: de winnaar koos, kaartjes kiezen en sturen', () => quizWereld('2027-01-15', '10:00', { vorige: 'ingevuld' }), async o => {
    const { A } = o, s = o.wereld.makers, klembord = () => A.ev('return window.klembord'); await vorigeWeek(o); await kijk(o, 'prijs-ingevuld', { heel: true });
    await A.ev(KLEMBORD + tik('[data-qb-kopie="film"]') + even(300));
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
  /** Wat er in de knop staat, en of je ziet dat hij nu niets doet. */
  const KNOP = `(e=>e&&[e.textContent,getComputedStyle(e).opacity<1])($('[data-act="qbStuurBeelden"]'))`;
  const kaartjes = s => s.mails.filter(m => m[0] === 'kaartjes').length, ingevuld = () => quizWereld('2027-01-15', '10:00', { vorige: 'ingevuld' });
  const TWEE = kiesBeelden(2) + midden('.qbbeelden'), STUUR = act('qbStuurBeelden'), DENK = even(700);
  proef('Prijs: de winnaar schrijft net als je de kaartjes stuurt', ingevuld, async o => {
    const { A } = o, s = o.wereld.makers, W = s.vorige, ZEGT = `return $('[data-uitleg]')?.textContent||''`; await vorigeWeek(o);
    await A.ev(TWEE + STUUR + DENK); gelijk('zonder bericht', (await A.ev(ZEGT)).includes('‘'), false);
    s.schrijf(W, 'O wacht, kan het ook een dag later?'); await A.ev(STUUR + DENK); await kijk(o, 'prijs-schreef-nog');
    gelijk('je leest het eerst', [(await A.ev(ZEGT)).includes('‘O wacht, kan het ook een dag later?’'), kaartjes(s), s.huidige(W).gestuurd_op], [true, 0, null]);
    await A.ev(STUUR + zieAct('qbAndere') + even(500)); gelijk('verstuurd', kaartjes(s), 1);
    gelijk('en klaar', await A.ev(`return !!$('[data-qb-niets]')`), false);
  });
  proef('Prijs: je doet de week dicht terwijl de kaartjes gaan', ingevuld, async o => {
    const { A } = o, s = o.wereld.makers, W = s.vorige, RIJ = `[data-qb-week="${W.id}"]`, erin = zie(RIJ) + tik(RIJ) + zie('.qbbeelden img') + even(700);
    await vorigeWeek(o); await A.ev(TWEE + STUUR + DENK); A.hangt = true; await A.ev(STUUR + even(300)); await kijk(o, 'prijs-bezig');
    await A.ev(TERUG); await kijk(o, 'overzicht-onderweg'); await A.ev(erin); await kijk(o, 'prijs-onderweg');
    gelijk('nog bezig', await A.ev('return ' + KNOP), [taal === 'en' ? 'Working…' : 'Bezig…', false]); await A.ev(STUUR + DENK + STUUR + TERUG);
    s.stuk = naam => (naam === 'quiz_stuur' ? 'voor' : null); A.hangt = false; await A.ev(even(900)); await kijk(o, 'overzicht-mislukt');
    await A.ev(erin); await kijk(o, 'prijs-mislukt'); s.stuk = null; await A.ev(midden('.qbbeelden') + STUUR + DENK + STUUR + zieAct('qbAndere') + even(600));
    gelijk('elk plaatje één keer', [s.huidige(W).beelden.length, Object.keys(s.bak).length, kaartjes(s)], [2, 2, 1]);
  });
  proef('Prijs: kaartjes kiezen terwijl je berichtje nog onderweg is', ingevuld, async o => {
    const { A } = o, s = o.wereld.makers, knop = () => A.ev('return ' + KNOP), zin = taal === 'en' ? 'Send 3 tickets' : 'Stuur 3 kaartjes'; await vorigeWeek(o);
    await A.ev(kiesBeelden(1) + vul('[data-qb-antwoord]', 'Ze komen eraan!') + even(100)); A.hangt = true;
    await A.ev(tik('[data-qb-stuur]') + even(300) + midden('.qbbeelden')); gelijk('de knop kan nu niets', (await knop())[1], true); await kijk(o, 'prijs-druk');
    await A.ev(kiesBeelden(2)); gelijk('erbij gekozen', await knop(), [zin, true]);
    A.hangt = false; await A.ev(tel('.gb.jij', '===2') + even(500)); gelijk('en nu wel', await knop(), [zin, false]);
    await A.ev(STUUR + DENK + STUUR + zieAct('qbAndere')); gelijk('verstuurd', [s.huidige(s.vorige).beelden.length, kaartjes(s)], [3, 1]);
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
  /** De winnaar stuurt een film, en er is al een tijd heen en weer geschreven. */
  function gepraat() {
    const s = quizWereld('2027-01-16', '10:00', { vorige: 'schreef' }), w = s.vorige, wij = tekst => s.rpc('quiz_stuur', { prijs: s.huidige(w).id, tekst, beelden: null });
    const rij = [['15', '10:02', wij, 'Ja hoor, zaterdag kan ook. Om hoe laat het liefst?'], ['15', '10:20', x => s.schrijf(w, x), 'Na acht uur, want ze werkt tot zeven.'],
      ['15', '10:24', wij, 'Dan zoek ik er een om half negen.'], ['15', '20:41', x => s.schrijf(w, x), 'Top! Of kan het ook deze film zijn? Die draait bij ons om de hoek.'],
      ['15', '20:41', () => s.schrijf(w, null, undefined, filmNr('Zuidwester'))]];
    for (const [dag, tijd, doe, tekst] of rij) { s.klok('2027-01-' + dag, tijd); doe(tekst) } s.klok('2027-01-16', '10:00'); return s;
  }
  proef('Prijs: een lang gesprek, met een film erin', gepraat, async o => {
    const { A } = o; await vorigeWeek(o); await kijk(o, 'prijs-lang', { heel: true });
    await A.ev(tik('[data-qb-helemaal]') + weg('[data-qb-helemaal]') + even(300)); await kijk(o, 'prijs-helemaal');
    await A.ev(boven + tik('[data-qb-niets]') + weg('[data-qb-niets]') + even(300)); await kijk(o, 'prijs-niets');
    await A.ev(DICHT); await open(o); await kijk(o, 'overzicht-niets');
    gelijk('de server houdt het open', (await o.wereld.makers.rpc('quiz_beheer')).data.weken.some(q => q.prijs?.wacht), true);
  });
  proef('Prijs: wie de kaartjes al kwijt is, schrijft alsnog', () => quizWereld('2027-01-22', '09:00', { vorige: 'stil' }), async o => {
    const { A } = o, s = o.wereld.makers; await vorigeWeek(o); await A.ev(zeker('qbGeefDoor') + zie('[data-qb-eerder]'));
    s.schrijf(s.vorige, 'Sorry, ik was op vakantie! Zijn ze er nog?', s.vorige.prijzen[1]); await A.ev(DICHT); await open(o); await kijk(o, 'overzicht-kwijt');
    await openWeek(o, s.vorige, '.qbgesprek'); await kijk(o, 'prijs-kwijt', { heel: true });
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
