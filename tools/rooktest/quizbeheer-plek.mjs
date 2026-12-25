// Meer proeven van quizbeheer.mjs: sta je na elke tik en na alles wat vanzelf binnenkomt nog waar je was, en is wat er gezegd wordt ook te zien? Dat meet
// alleen een echte browser. Ze heten allemaal 'Plek: …', dus --alleen=plek draait precies deze.
import { quizWereld } from './quizbeheer-wereld.mjs';
import { KAART } from './quizbeheer-prijs.mjs';
import { act, even, midden, tik, vul, zie, zieAct } from './quizbeheer-proeven.mjs';

/** De boven- en onderkant van iets (px), of null. */
const plekVan = zoek => `(e=>{if(!e)return null;const r=e.getBoundingClientRect();return [Math.round(r.top),Math.round(r.bottom)]})($('${zoek}'))`;
/** Is dit in zijn geheel te zien: onder de kop die blijft staan, en boven de tabbalk of het toetsenbord? */
const inBeeld = zoek => `(()=>{const e=$('${zoek}');if(!e)return 'staat er niet';const r=e.getBoundingClientRect(),p=$('#panel').getBoundingClientRect(),k=$('#panel .kopbalk');
  const boven=p.top+(k?k.getBoundingClientRect().height:0),onder=Math.min(p.bottom,visualViewport.height);
  return r.top>=boven-1&&r.bottom<=onder+1?'te zien':JSON.stringify([r.top,r.bottom,boven,onder].map(Math.round))})()`;
const ONDERAAN = `$('#panel').scrollTop=99999;${even(200)}`, SCHUIF = `$('#panel').scrollTop`;
const VERVERS = `await (await import('/src/features/quizbeheer/doen.js')).ververs();${even(500)}`;
const STAPEL = `(await import('/src/core/sheets.js')).stapel().map(d=>d.k).join(' ')`;

/** → [{naam, fn, server}], zoals in quizbeheer-proeven.mjs. */
export function maakPlek({ kijk, gelijk, tot }) {
  const proeven = [], proef = (naam, server, fn) => proeven.push({ naam: 'Plek: ' + naam, fn, server });
  /** Zoals Laurens er komt: Profiel, Instellingen, het beheer, de week. */
  async function week(o, q, wacht = '.kopbalk .konder') {
    await o.A.ev(`__kb.navigate('tab',{id:'profiel'});${even(400)}await sheet({k:'settings'});${zieAct('qbOpen')}${act('qbOpen')}${zie('.qbkop')}`);
    await o.A.ev(`(await import('/src/features/quizbeheer/week-actions.js')).openWeek('quizWeek','${q.id}');${zie(wacht)}${even(700)}`);
  }
  /** Zie je dit, en is het niet toevallig dat je het ziet: ook na een tik onderaan het scherm. */
  const zieJe = async (o, wat, zoek) => gelijk(wat, await o.A.ev(`return ${inBeeld(zoek)}`), 'te zien');

  proef('een klein venster wegvegen', () => quizWereld('2027-01-20', '21:15'), async o => {
    const { A } = o, q = o.wereld.makers.deze; await week(o, q, '[data-qb-nakijk]');
    for (const zoek of [`[data-qb-nakijk="${q.id}/7"]`, `[data-qb-speler]`, '[data-qb-tijd]']) {
      await A.ev(midden(zoek)); const y = await A.ev('return ' + SCHUIF);
      await A.ev(tik(zoek) + even(700)); gelijk('het venster is open', (await A.ev('return ' + STAPEL)).split(' ').length, 4);
      await A.ev(`$('.scrim').click();${even(700)}`); gelijk('na wegvegen: ' + zoek, await A.ev(`return [${STAPEL},${SCHUIF}]`), ['settings quizBeheer quizWeek', y]);
    }
    await kijk(o, 'plek-weggeveegd');
  });
  for (const [naam, server] of [
    ['een week overslaan', () => quizWereld('2027-01-16', '10:00', { films: 3, vragen: 0 })],
    ['afzeggen', () => quizWereld('2027-01-17', '15:10', { vragen: 13, aantal: 9 })], ['ongeldig verklaren', () => quizWereld('2027-01-20', '21:15')]
  ]) proef(naam + ', en dan lukt het niet', server, async o => {
    const { A } = o, s = o.wereld.makers; await week(o, s.deze); await A.ev(ONDERAAN + act('qbAf') + even(700)); await zieJe(o, 'de uitleg', '[data-uitleg]');
    await zieJe(o, 'de knop', '[data-act="qbAf"]'); await kijk(o, 'plek-uitleg-' + naam.split(' ')[0]);
    s.stuk = () => 'voor'; await A.ev(act('qbAf') + zie('[data-fout]') + even(500)); await zieJe(o, 'de fout', '[data-fout]'); await kijk(o, 'plek-fout-' + naam.split(' ')[0]);
  });
  proef('er komt een bericht binnen terwijl je leest of typt', () => quizWereld('2027-01-15', '10:00', { vorige: 'ingevuld' }), async o => {
    const { A } = o, s = o.wereld.makers; await week(o, s.vorige, '.ginvoer'); const lees = '.gb';
    await A.ev(midden(lees)); const y = await A.ev('return ' + plekVan(lees)); s.schrijf(s.vorige, 'Hoi! Mag het ook een dag later?');
    await A.ev(VERVERS); gelijk('wat je las', await A.ev('return ' + plekVan(lees)), y); await kijk(o, 'plek-bericht');
    await A.ev(midden('.ginvoer') + vul('.ginvoer textarea', 'Ja hoor, za') + even(100)); const veld = await A.ev('return ' + plekVan('.ginvoer textarea'));
    s.schrijf(s.vorige, 'O wacht, zondag kan ook!'); await A.ev(VERVERS);
    gelijk('je typt door', await A.ev(`const v=$('.ginvoer textarea');return [${plekVan('.ginvoer textarea')},v.value,document.activeElement===v]`), [veld, 'Ja hoor, za', true]);
    // Enter verstuurt, en je staat nog in het veld
    await A.ev(vul('.ginvoer textarea', 'Ja hoor, zaterdag kan ook.')); const toets = (type, meer) => A.doe('Input.dispatchKeyEvent', {
      type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, ...meer
    });
    await toets('keyDown', { text: '\r' }); await toets('keyUp'); await tot(A, 'verstuurd', `return document.querySelectorAll('.gb.jij').length`, 2); await A.ev(even(400));
    gelijk('nog in het veld', await A.ev(`const v=$('.ginvoer textarea');return [v.value,document.activeElement===v]`), ['', true]); await zieJe(o, 'het veld', '.ginvoer textarea');
    gelijk('op de server', s.huidige(s.vorige).berichten.at(-1).tekst, 'Ja hoor, zaterdag kan ook.'); await kijk(o, 'plek-verstuurd');
  });
  proef('de kaartjes komen binnen', () => quizWereld('2027-01-16', '10:00', { vorige: 'gestuurd' }), async o => {
    const { A } = o, s = o.wereld.makers; s.schrijf(s.vorige, 'Dank je wel! Moet ik de code nog uitprinten, of kan het gewoon met mijn telefoon?');
    s.plaat = { type: 'image/png', body: await A.ev(`const n=0;${KAART}return btoa([...new Uint8Array(await b.arrayBuffer())].map(x=>String.fromCharCode(x)).join(''))`) };
    // dat ene verzoek laten we wachten
    await A.ev(`const echt=window.fetch;window.fetch=(u,...r)=>/kaartjes/.test(String(u?.url||u))?new Promise(k=>{window.los=()=>k(echt(u,...r))}):echt(u,...r)`);
    await week(o, s.vorige, '.ginvoer'); await kijk(o, 'plek-kaartjes-laden'); await A.ev(midden('.gb:last-child')); const y = await A.ev('return ' + plekVan('.gb:last-child'));
    await A.ev(`window.los();${zie('.qbbeelden img')}${even(400)}`); gelijk('het bericht', await A.ev('return ' + plekVan('.gb:last-child')), y); await kijk(o, 'plek-kaartjes-er');
  });
  return proeven;
}
