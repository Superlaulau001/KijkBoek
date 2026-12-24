// Maakt de schetsen van ontwerp 4, 'Het gordijn': de zaal van ontwerp 1, het spelen van ontwerp 3 en de uitslag van ontwerp 2, met één nieuw idee: het
// gordijn is de klok. Gebruik: node docs/ontwerp/quiz/maken/gordijn.mjs   (schrijft docs/ontwerp/quiz/4-gordijn/)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const hier = fileURLToPath(new URL('..', import.meta.url)), map = join(hier, '4-gordijn'); mkdirSync(join(map, 'extra'), { recursive: true });
const lees = naam => readFileSync(join(hier, naam), 'utf8');
const vervang = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('niet precies één keer: ' + a.slice(0, 80)); return s.replace(a, () => b) };
const blad = (naam, titel, css, html, vast = true) => {
  const uit = `<!doctype html>\n<html lang="nl">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<title>${titel}</title>\n<link rel="stylesheet" href="../stijl.css">\n<style>\n${css.trim()}\n</style>\n</head>\n<body${vast ? ' data-vast' : ''}>\n${html.trim()}\n</body>\n</html>\n`;
  writeFileSync(join(map, naam + '.html'), naam.startsWith('extra/') ? uit.replaceAll('../stijl.css', '../../stijl.css').replaceAll('../../beeld/', '../../../beeld/') : uit);
};

/* ---- het spelen ---- */
const SPEEL = `
:root { --veilig-boven: 47px; --veilig-onder: 34px; }   /* statusbalk en thuisbalk; in de app de echte */
/* Van boven naar beneden: de kop, het doek (altijd even hoog, op dezelfde plek), de vraag vlak boven de antwoorden, en de antwoorden bij je duim. */
body { display: flex; flex-direction: column; height: 100vh; overflow: hidden; }
.kop { flex: none; display: flex; align-items: center; gap: 2px; min-height: calc(var(--veilig-boven) + 44px); padding: var(--veilig-boven) 20px 0 6px; font-weight: 500; font-size: min(1.0625rem, 19px); }
.kop span { flex: 1; } .kop b { color: var(--kleur-jij); font-weight: 600; font-size: min(1.25rem, 22px); font-variant-numeric: tabular-nums; }
.sluit { flex: none; display: grid; place-items: center; width: 44px; height: 44px; color: var(--kleur-tekst-zacht); }
/* Het doek van de zaal: even breed als bij een groep. Erachter het licht, of de film. */
.doek { flex: none; position: relative; isolation: isolate; width: 100%; height: min(56.25vw, 26vh); overflow: hidden; background: var(--film-zwart); }
.licht { background: radial-gradient(ellipse 70% 90% at 50% 46%, var(--rang-1) 40%, var(--rang-3) 130%); }
/* Het gordijn is de klok: --dicht loopt in tien seconden van bijna open naar 1. Elke helft rekt uit vanaf de zijkant (transform: scaleX), zoals een
   gordijn dat uit zijn plooien komt. Alleen transform beweegt, dus het hapert niet. */
.gordijn::before, .gordijn::after { content: ""; position: absolute; inset-block: 0; z-index: 1; width: 50.2%; transform: scaleX(var(--dicht)); background:
  repeating-linear-gradient(90deg, var(--waas-0) 0, var(--waas-0) 5px, var(--waas-1) 22px, var(--waas-0) 36px, var(--waas-1) 50px, var(--waas-0) 66px, var(--waas-0) 70px) var(--zaal-stoel-dicht); }
.gordijn::before { left: 0; transform-origin: left; } .gordijn::after { right: 0; transform-origin: right; }
.tel { position: absolute; inset: 0; z-index: 2; display: grid; place-items: center; color: var(--kleur-cijfer); font-weight: 600; font-size: min(8.25rem, 17vh); line-height: 1; letter-spacing: -.03em; font-variant-numeric: tabular-nums; }
.doek img { display: block; width: 100%; height: 100%; object-fit: cover; } .donker img { opacity: .4; }
/* Je punten staan op het doek: over de film heen, of groot op zwart als er geen beeld is */
.erbij { position: absolute; inset: auto 0 0; margin: 0; padding: 44px 20px 8px; background: linear-gradient(var(--avond-0), var(--avond-3)); color: var(--kleur-jij); font-weight: 600; font-size: min(2.5rem, 42px); line-height: 1.12; letter-spacing: -.01em; }
.zwart .erbij { inset: 0; display: grid; place-items: center; padding: 0 20px; background: none; font-size: min(3.25rem, 12vw); }
.zin { position: absolute; inset: 0; z-index: 2; display: grid; place-content: center; margin: 0; padding: 0 28px; font-weight: 500; font-size: min(1.375rem, 25px); line-height: 1.28; text-align: center; text-wrap: balance; }
.vraag { flex: 1; min-height: 0; display: flex; align-items: flex-end; margin: 0; padding: 14px 20px 20px; font-weight: 600; font-size: min(2rem, 36px, 9.2vw); line-height: 1.18; letter-spacing: -.015em; } .vraag span { text-wrap: balance; }
.vraag.lang { font-size: min(1.5rem, 25px, 6.4vw); line-height: 1.22; letter-spacing: -.01em; } .vraag.uit { color: var(--kleur-tekst-zacht); }
.antw { flex: none; display: grid; gap: 8px; margin: 0; padding: 0 20px max(var(--veilig-onder), 12px); list-style: none; }
/* Een letter verandert nooit van plek of dikte; alleen het licht verandert. Rechts is altijd al ruimte voor het teken en voor jouw hoofd. */
.antw button { position: relative; display: flex; align-items: center; width: 100%; min-height: max(clamp(54px, 7.6vh, 66px), 2.4em + 12px); padding: 6px 88px 6px 16px; border-radius: 8px; background: var(--kleur-vlak-2); font-weight: 500; font-size: min(1.1875rem, 22px, 5.4vw); line-height: 1.2; }
.antw span { text-wrap: balance; overflow-wrap: anywhere; } .antw .uit { background: none; color: var(--kleur-tekst-zacht); }
.antw .mijn { background: var(--kleur-helder); } .antw .goed { background: var(--kleur-papier); color: var(--kleur-op-papier); } .antw .mis { background: var(--kleur-vlak-2); }
.antw .ic { position: absolute; right: 58px; } .antw .av { position: absolute; right: 13px; }
.av { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: var(--c, var(--kleur-jij)); color: var(--avatar-tekst); font-weight: 600; font-size: 1rem; line-height: 1; }
.vo { position: absolute; width: 1px; height: 1px; margin: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }`;
const KRUIS = '<button class="sluit" aria-label="Sluiten"><svg class="ic" width="26" height="26" viewBox="0 0 24 24" style="stroke-width:2.2" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg></button>';
const VINK = '<svg class="ic" width="26" height="26" viewBox="0 0 24 24" style="stroke-width:2.6" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>', FOUT = '<svg class="ic" width="26" height="26" viewBox="0 0 24 24" style="stroke-width:2.6" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>', IK = '<b class="av" aria-hidden="true">J</b>';
const kop = (tekst, punten) => `<header class="kop">${KRUIS}<span>${tekst}</span>${punten ? `<b>${punten}<span class="vo"> punten</span></b>` : ''}</header>`;
/** s = seconden over. Bij 10 zie je aan elke kant nog net een rand van het gordijn. */
const klok = s => `<div class="doek licht gordijn" style="--dicht: ${(.07 + .93 * (1 - s / 10)).toFixed(3)}" role="timer" aria-label="Nog ${s} seconden"><b class="tel" aria-hidden="true">${s}</b></div>`;
const dicht = zin => `<div class="doek gordijn" style="--dicht: 1">${zin ? `<p class="zin">${zin}</p>` : ''}</div>`;
const film = (beeld, punten) => `<div class="doek${punten ? '' : ' donker'}"><img src="../../beeld/${beeld}.webp" alt="">${punten ? `<p class="erbij">+ ${punten} punten</p>` : ''}</div>`;
const VRAAG = 'In welke film gaat een brief met een raket naar de maan?', ANTW = ['Post voor de maan', 'De ring van Saturnus', 'Radio Nacht', 'Het laatste perron'];
const vraag = (v = VRAAG, uit = false) => `<h1 class="vraag${v.length > 70 ? ' lang' : ''}${uit ? ' uit' : ''}"><span>${v}</span></h1>`;
/** soort[i] = '' (nog te kiezen), 'uit', 'mijn', 'goed', 'goed ik' (goed en van jou) of 'mis' (van jou, en fout) */
const antw = (soort = [], a = ANTW, toets = false) => `<ul class="antw">${a.map((x, i) => { const s = soort[i] || '', ik = /mijn|ik|mis/.test(s); return `<li><button${s ? ` class="${s.split(' ')[0]}"` : ''}>${toets ? `<kbd>${i + 1}</kbd>` : ''}<span>${x}</span>${s.startsWith('goed') ? VINK : s === 'mis' ? FOUT : ''}${ik ? IK : ''}</button></li>` }).join('')}</ul>`;

blad('vraag', 'De vraag, nog 6 seconden', SPEEL, `${kop('Vraag 7 van 15', '715')}${klok(6)}${vraag()}${antw()}`);
blad('gekozen', 'Je hebt gekozen, nog 4 seconden', SPEEL, `${kop('Vraag 7 van 15', '715')}${klok(4)}${vraag()}${antw(['mijn', 'uit', 'uit', 'uit'])}`);
blad('antwoord', 'Goed', SPEEL, `${kop('Vraag 8 begint over 3', '843')}${film('b-maan', 128)}${vraag(VRAAG, true)}${antw(['goed ik', 'uit', 'uit', 'uit'])}`);
blad('antwoord-fout', 'Fout', SPEEL, `${kop('Vraag 8 begint over 3', '715')}${film('b-maan')}${vraag(VRAAG, true)}${antw(['goed', 'uit', 'mis', 'uit'])}`);
for (const s of [10, 2]) blad(`extra/vraag-${s}`, `De vraag, nog ${s} seconden`, SPEEL, `${kop('Vraag 7 van 15', '715')}${klok(s)}${vraag()}${antw()}`);
blad('extra/tijd-om', 'De tijd is om', SPEEL, `${kop('Vraag 7 van 15', '715')}${dicht()}${vraag()}${antw(['mijn', 'uit', 'uit', 'uit'])}`);
blad('extra/zonder-beeld', 'Goed, zonder beeld van de film', SPEEL, `${kop('Vraag 8 begint over 3', '843')}<div class="doek zwart"><p class="erbij">+ 128 punten</p></div>${vraag(VRAAG, true)}${antw(['goed ik', 'uit', 'uit', 'uit'])}`);
blad('extra/even-weg', 'Even weg geweest', SPEEL, `${kop('Vraag 8 begint over 3', '715')}${dicht('Je was even weg. Deze&nbsp;vraag telt niet.')}${vraag(VRAAG, true)}${antw(['goed', 'uit', 'uit', 'uit'])}`);
const LANG = 'In welke film kiest de postbode tussen een beloofde brief en de laatste raket die hem van de maan naar huis kan brengen?', LANGE = ['De eeuwige zonneschijn van een schoon geheugen', 'Ontmoetingen van de derde soort', 'Het grote handboek voor de ruimtelifter', 'Post voor de maan'];
blad('extra/vraag-lang', 'De langste vraag', SPEEL, `${kop('Vraag 7 van 15', '715')}${klok(6)}${vraag(LANG)}${antw([], LANGE)}`);

/* wachten en je punten: de zaal, met jou op je stoel */
const ZAAL = `${SPEEL}
.zaal { flex: 1; min-height: 0; display: flex; align-items: flex-end; justify-content: center; gap: 14px; overflow: hidden; background: radial-gradient(ellipse 92% 80% at 50% 0%, var(--zaal-wand), var(--waas-0) 78%); }
.st { position: relative; flex: none; width: calc(50vw - 55px); height: clamp(96px, 16vh, 136px); margin-bottom: 10px; border-radius: 30px 30px 10px 10px; }
.st i { position: absolute; inset: 0; z-index: 1; border-radius: inherit; background: var(--zaal-stoel); } .st.uit i::after { content: ""; position: absolute; inset: 0; border-radius: inherit; background: var(--kleur-achtergrond); opacity: .45; }
.st + .st::before { content: ""; position: absolute; left: -17px; bottom: -9px; z-index: 2; width: 20px; height: 66px; border-radius: 9px 9px 5px 5px; background: var(--zaal-stoel-dicht); }
.st .av { position: absolute; left: 50%; bottom: calc(100% - 18px); width: 64px; height: 64px; margin-left: -32px; padding-bottom: 18px; font-size: 1.625rem; } .st.uit .av { --c: var(--kleur-helder); }
.onder { flex: none; margin: 0; padding: 22px 20px calc(var(--veilig-onder) + 14px); text-align: center; } .onder p { margin: 0; color: var(--zaal-tekst); font-size: var(--tekst-lg); line-height: 1.35; text-wrap: balance; }
.knop { display: grid; place-items: center; width: 100%; min-height: 52px; margin-top: 16px; padding: 8px 18px; border-radius: 8px; background: var(--kleur-accent); color: var(--kleur-op-accent); font-weight: 600; text-align: center; }`;
const RIJ = '<div class="zaal" aria-hidden="true"><span class="st uit"><b class="av"></b><i></i></span><span class="st"><b class="av">J</b><i></i></span><span class="st uit"><b class="av"></b><i></i></span></div>';
blad('wachten', 'Vlak voor het begin', `${ZAAL}
.straks { position: absolute; inset: 0; z-index: 2; display: grid; place-content: center; margin: 0; padding-bottom: 8px; font-weight: 500; font-size: 1.25rem; line-height: 1.2; text-align: center; } .straks b { display: block; font-weight: 600; font-size: min(7rem, 15vh, 30vw); line-height: 1.05; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }`,
  `${kop('')}<div class="doek gordijn" style="--dicht: 1"><h1 class="straks">De quiz begint over <b role="timer">2:41</b></h1></div>${RIJ}<div class="onder"><p>Blijf in de app. Ga je tijdens een vraag weg, dan telt die niet.</p></div>`);
blad('punten', 'Na vraag 15', `${ZAAL}
.score { position: absolute; inset: 0; display: grid; align-content: center; justify-items: center; margin: 0; padding: 0 20px 4px; } .score h1 { margin: 0; color: var(--kleur-jij); font-weight: 600; font-size: min(5.75rem, 13vh, 25vw); line-height: .95; letter-spacing: -.02em; } .score h1 span { font-size: 1.375rem; letter-spacing: 0; }
.score p { margin: 10px 0 0; font-weight: 500; font-size: var(--tekst-lg); } .streep { display: flex; gap: 4px; width: 100%; max-width: 350px; margin-top: 14px; } .streep i { flex: 1; height: 5px; background: var(--rang-1); } .streep .leeg { background: var(--kleur-vlak-2); }`,
  `${kop('')}<div class="doek"><div class="score"><h1>1.486<span> punten</span></h1><div class="streep" aria-hidden="true">${'<i></i>'.repeat(12)}${'<i class="leeg"></i>'.repeat(3)}</div><p>12 van de 15 vragen goed</p></div></div>${RIJ}<div class="onder"><p>Donderdag om 12:00 staat de top 5 in de groep.</p><button class="knop">Naar de chat</button></div>`);

/* laptop: dezelfde schermen, met de vier antwoorden naast elkaar zoals de toetsen 1 tot en met 4 */
const GROOT = `${SPEEL}
:root { --veilig-boven: 14px; --veilig-onder: 0px; }
body { max-width: 1000px; margin: 0 auto; justify-content: center; padding: 0 20px; } .kop { padding-inline: 0; font-size: 1.25rem; min-height: 72px; } .kop .sluit { margin-left: -9px; } .kop b { font-size: 1.5rem; }
.doek { height: min(40vh, 410px); } .tel { font-size: min(13rem, 26vh); } .vraag { flex: none; padding: 40px 0 36px; font-size: 3rem; } .erbij { font-size: 3.5rem; padding-inline: 28px; }
.antw { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; padding: 0 0 48px; } .antw li { display: grid; } .antw button { flex-direction: column; align-items: flex-start; gap: 12px; min-height: 136px; padding: 16px 16px 18px; font-size: 1.375rem; }
kbd { display: grid; place-items: center; width: 34px; height: 34px; border: 1px solid var(--kleur-rand); border-radius: 6px; color: var(--kleur-tekst-zacht); font: 500 1.125rem/1 var(--font-tekst); } .antw .ic { top: 20px; right: 60px; } .antw .av { top: 16px; right: 16px; } .goed kbd { color: inherit; }`;
blad('vraag-laptop', 'De vraag op een laptop', GROOT, `${kop('Vraag 7 van 15', '715')}${klok(6)}${vraag()}${antw([], ANTW, true)}`);
blad('extra/antwoord-laptop', 'Goed, op een laptop', GROOT, `${kop('Vraag 8 begint over 3', '843')}${film('b-maan', 128)}${vraag(VRAAG, true)}${antw(['goed ik', 'uit', 'uit', 'uit'], ANTW, true)}`);

/* ---- een speelbare proef: drie vragen, om te voelen of het gordijn rustig genoeg beweegt. In de app komt de tijd van de server. ---- */
const VRAGEN = [[VRAAG, ANTW, 1, 'b-maan'], ['Welke chauffeur rijdt tot de ochtend rondjes door de stad?', ['Die uit Perron 5a', 'Die uit Hotel Halfweg', 'Die uit Nachtbus 88', 'Die uit Kermis in maart'], 3, 'b-bus'], ['In welke film drinkt een dame met een parelketting elke ochtend thee?', ['Tante Tornado', 'Mevrouw Okapi', 'De kaasdief', 'Duif negen'], 2, 'b-okapi']];
blad('speel', 'Speel drie vragen', `${ZAAL}
.rest { flex: 1; min-height: 0; display: flex; flex-direction: column; } .kop span { white-space: nowrap; }
.straks { position: absolute; inset: 0; z-index: 2; display: grid; place-content: center; margin: 0; font-weight: 500; font-size: 1.25rem; line-height: 1.2; text-align: center; } .straks b { display: block; font-weight: 600; font-size: min(7rem, 15vh, 30vw); line-height: 1.05; letter-spacing: -.02em; }
.gordijn::before, .gordijn::after { transition: transform var(--duur, 0s) var(--soort, linear); }
.doek img { position: absolute; inset: 0; opacity: 0; transition: opacity .25s; } .doek.toon { background: var(--film-zwart); } .doek.toon img { opacity: 1; } .doek.toon.donker img { opacity: .4; }
.erbij { z-index: 2; opacity: 0; } .toon .erbij:not(:empty) { opacity: 1; transition: opacity .3s .2s; }
.tel.laatste { animation: tik 1s ease-out; } @keyframes tik { from { transform: scale(1.14); } 40% { transform: none; } }
.antw .mijn .av { animation: op .22s ease-out; } @keyframes op { from { transform: translateY(14px); opacity: 0; } }
.score { position: absolute; inset: 0; z-index: 2; display: grid; align-content: center; justify-items: center; margin: 0; background: var(--film-zwart); } .score h1 { margin: 0; color: var(--kleur-jij); font-weight: 600; font-size: min(5.75rem, 13vh, 25vw); line-height: .95; letter-spacing: -.02em; } .score h1 span { font-size: 1.375rem; letter-spacing: 0; } .score p { margin: 10px 0 0; font-weight: 500; font-size: var(--tekst-lg); }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { transition: none !important; animation: none !important; } }`,
`<header class="kop">${KRUIS}<span id="kop"></span><b id="punten"></b></header><div class="doek licht gordijn" style="--dicht: 1" id="doek"></div><div class="rest" id="rest"></div>
<script>
const VRAGEN = ${JSON.stringify(VRAGEN)}, VINK = ${JSON.stringify(VINK)}, FOUT = ${JSON.stringify(FOUT)}, IK = ${JSON.stringify(IK)}, ANTW = [], RIJ = ${JSON.stringify(RIJ)};
const vraag = ${vraag.toString().replace('v = VRAAG', 'v')}, antw = ${antw.toString()};
const $ = id => document.getElementById(id), doek = $('doek'), slaap = ms => new Promise(r => setTimeout(r, ms)), stil = matchMedia('(prefers-reduced-motion: reduce)').matches;
const gordijn = (dicht, ms, soort) => { doek.style.setProperty('--duur', ms + 'ms'); doek.style.setProperty('--soort', soort || 'linear'); doek.style.setProperty('--dicht', dicht) };
async function speel() {
  let totaal = 0, goed = 0; $('punten').textContent = ''; $('kop').textContent = ''; doek.classList.remove('toon', 'donker'); gordijn(1, 0);
  $('rest').innerHTML = RIJ + '<div class="onder"><p>Verzonnen films.<br>De antwoorden kun je raden.</p></div>';
  doek.innerHTML = '<p class="straks">De quiz begint over <b id="straks"></b></p>';
  for (let s = 3; s; s--) { $('straks').textContent = '0:0' + s; await slaap(1000) }
  for (let nr = 1; nr <= VRAGEN.length; nr++) {
    const [tekst, antwoorden, juist, beeld] = VRAGEN[nr - 1]; let keuze = 0, na = 0; const begin = performance.now();
    const teken = soort => { $('rest').innerHTML = vraag(tekst, !!soort) + antw(antwoorden.map((x, i) => soort ? (i + 1 === juist ? (keuze === juist ? 'goed ik' : 'goed') : i + 1 === keuze ? 'mis' : 'uit') : keuze ? (i + 1 === keuze ? 'mijn' : 'uit') : ''), antwoorden) };
    doek.classList.remove('toon', 'donker'); doek.innerHTML = '<b class="tel"></b><img alt="" src="../../beeld/' + beeld + '.webp"><p class="erbij"></p>'; teken();
    $('kop').textContent = 'Vraag ' + nr + ' van ' + VRAGEN.length; $('punten').textContent = totaal || '';
    $('rest').onclick = e => { const b = e.target.closest('.antw button'); if (!b || keuze || performance.now() - begin > 10000) return; keuze = [...document.querySelectorAll('.antw button')].indexOf(b) + 1; na = performance.now() - begin; teken() };
    const tel = doek.querySelector('.tel'); gordijn(.07, 420, 'ease-out');
    for (let s = 10; s; s--) {
      tel.textContent = s; tel.classList.remove('laatste'); if (s <= 3) { void tel.offsetWidth; tel.classList.add('laatste') }
      if (s === 10) { await slaap(420); if (!stil) gordijn(1, 9580) }
      if (stil) gordijn(.07 + .93 * (1 - s / 10), 0);
      await slaap(begin + (11 - s) * 1000 - performance.now());
    }
    tel.remove(); gordijn(1, 0); await slaap(900);
    const punten = keuze === juist ? 100 + Math.round(50 * (10000 - na) / 10000) : 0; totaal += punten; goed += !!punten;
    doek.querySelector('.erbij').textContent = punten ? '+ ' + punten + ' punten' : ''; doek.classList.toggle('donker', !punten); doek.classList.add('toon'); gordijn(0, 480, 'cubic-bezier(.3, 0, .2, 1)'); teken('uitkomst'); $('punten').textContent = totaal || '';
    for (let s = 4; s; s--) { $('kop').textContent = nr < VRAGEN.length ? 'Vraag ' + (nr + 1) + ' begint over ' + s : 'Je punten komen zo'; await slaap(1000) }
  }
  $('kop').textContent = $('punten').textContent = ''; $('rest').onclick = null;
  doek.innerHTML = '<div class="score"><h1>' + totaal + '<span> punten</span></h1><p>' + goed + ' van de 3 vragen goed</p></div>'; $('rest').innerHTML = RIJ + '<div class="onder"><button class="knop">Nog een keer</button></div>'; $('rest').querySelector('.knop').onclick = speel;
}
document.querySelector('.sluit').onclick = () => location.reload();
document.addEventListener('keydown', e => { if (/^[1-4]$/.test(e.key)) document.querySelectorAll('.antw button')[e.key - 1]?.click() });
doek.innerHTML = '<p class="straks">Filmquiz</p>'; $('rest').innerHTML = RIJ + '<div class="onder"><p>Drie vragen, tien seconden per vraag.</p><button class="knop">Begin</button></div>'; $('rest').querySelector('.knop').onclick = speel;
</script>`);

/* ---- de uitslag ---- */
const TABS = /<nav class="tabs"[\s\S]*<\/nav>/.exec(lees('1-zaal/pagina.html'))[0], TABCSS = `
.tabs { position: fixed; inset: auto 0 0; z-index: 6; display: flex; height: 70px; padding: 0 8px; border-top: 1px solid var(--kleur-lijn); background: var(--kleur-achtergrond); }
.tabs button { flex: 1; display: grid; place-items: center; height: 50px; margin-top: -1px; border-top: 3px solid transparent; color: var(--kleur-tekst-zacht); } .tabs [aria-current] { border-top-color: var(--kleur-accent); color: var(--kleur-tekst); }`;
const PAGKOP = '<header class="pkop"><button aria-label="Terug"><svg class="ic" viewBox="0 0 24 24" width="26" height="26" style="stroke-width:2.2" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button><h1>Filmquiz</h1></header>';
const UITSLAG = `
body { display: flex; flex-direction: column; height: 100vh; padding-bottom: 70px; overflow: hidden; }
.pkop { flex: none; display: flex; align-items: center; gap: 2px; padding: 52px 6px 5px; border-bottom: 1px solid var(--kleur-lijn); } .pkop button { display: grid; place-items: center; width: 44px; height: 48px; } .pkop h1 { margin: 0; font-weight: 600; font-size: 1.25rem; line-height: 1.2; }
/* De top 5 in de cijfers van de Top 10 op Start. Elke plek heeft een vaste maat; een lange naam krijgt puntjes. */
.top { margin: 0; padding: 26px 20px 0; list-style: none; } .top li { --hoog: 36px; --naam: 1.375rem; display: grid; grid-template-columns: 76px minmax(0, 1fr) auto; align-items: last baseline; column-gap: 12px; } .top li + li { margin-top: 20px; }
.cijfer { display: block; color: var(--rang-1); font-weight: 600; font-size: calc(var(--hoog) / .729); line-height: .729; } .top b { overflow: hidden; font-weight: 600; font-size: var(--naam); line-height: 1.12; text-overflow: ellipsis; white-space: nowrap; } .top em { font-weight: 500; font-style: normal; font-size: var(--tekst-lg); line-height: 1; font-variant-numeric: tabular-nums; }
.top li:nth-child(1) { --hoog: 104px; --naam: 2.625rem; } .top li:nth-child(1) em { font-size: var(--tekst-xl); } .top li:nth-child(2) { --hoog: 58px; --naam: 1.75rem; } .top li:nth-child(3) { --hoog: 47px; --naam: 1.5rem; }
.top .jij, .top .jij .cijfer { color: var(--kleur-jij); }
.plek { display: flex; align-items: last baseline; gap: 14px; margin: auto 20px 0; line-height: 1.3; } .plek .cijfer { --hoog: 41px; flex: none; color: var(--kleur-jij); }
.sluitop { margin: 20px 20px 12px; color: var(--kleur-tekst-zacht); } .knop { display: grid; place-items: center; min-height: 52px; margin: 0 20px 20px; border-radius: 8px; background: var(--kleur-accent); color: var(--kleur-op-accent); font-weight: 600; text-align: center; }${TABCSS}`;
const top = (l, jij) => `<ol class="top">${l.map(([naam, p], i) => `<li${i + 1 === jij ? ' class="jij"' : ''}><span class="cijfer">${i + 1}</span><b>${naam}</b><em>${p}</em></li>`).join('')}</ol>`;
const slot = (plek, rest) => `<p class="plek"><span class="cijfer">${plek}</span><span>${rest}</span></p><p class="sluitop">De groep sluit vanavond om 23:59.</p><button class="knop">Groepschat</button>${TABS}`;
blad('uitslag', 'De uitslag', UITSLAG, PAGKOP + top([['Zeynep', '1.932'], ['Milan', '1.905'], ['Roos', '1.861'], ['Thijs', '1.840'], ['Puck', '1.822']]) + slot('23e', 'van de 143,<br>met 1.486 punten'));
blad('extra/uitslag-top5', 'De uitslag, jij staat erbij', UITSLAG, PAGKOP + top([['Zeynep', '1.932'], ['filmliefhebber_uit_groningen', '1.905'], ['Jij', '1.861'], ['Thijs', '1.840'], ['Puck', '1.822']], 3) + slot('3e', 'van de 143,<br>met 1.861 punten'));

/* ---- de kaart en de quizpagina: ontwerp 1, met de week van ontwerp 2 en een rustiger beeld ---- */
writeFileSync(join(map, 'kaart.html'), vervang(vervang(lees('1-zaal/kaart.html'), '../../beeld/a-saturnus.webp', '../../beeld/b-maan.webp'), '.quiz img { object-position: 50% 100%; }', '.quiz img { width: 260%; max-width: none; height: 338px; margin: -26px 0 0 -14%; object-position: 0 0; }'));
let p = lees('1-zaal/pagina.html');
p = vervang(p, '\n  <button class="knop">Oefen met drie vragen</button>\n</section>', '\n</section>');
p = p.replace(/<dl class="week">[\s\S]*?<\/dl>/, `<table class="week">
    <tr class="wit"><th scope="row">Vandaag</th><td></td><td>opgeven</td></tr>
    <tr><th scope="row">Maandag</th><td>12:00</td><td>de films</td></tr>
    <tr class="wit"><th scope="row">Woensdag</th><td>20:00</td><td>de quiz, 4&nbsp;minuten</td></tr>
    <tr><th scope="row">Donderdag</th><td>12:00</td><td>de top 5</td></tr>
  </table>`);
p = p.replace(/\.week \{ margin: 0; \}[^\n]*\n\.week dt[^\n]*\n/, `.week { width: 100%; border-collapse: collapse; color: var(--kleur-tekst-zacht); text-align: left; } .week th, .week td { height: 48px; padding: 6px 16px 6px 0; font-weight: inherit; white-space: nowrap; } .week td:last-child { width: 100%; padding-right: 0; white-space: normal; } .week tr + tr { border-top: 1px solid var(--kleur-lijn); } .week .wit { color: var(--kleur-tekst); font-weight: 500; }\n.stuk .knop { margin-top: 18px; }\n`);
p = vervang(p, 'Ga je tijdens een vraag uit de app, dan telt die vraag niet.</p>\n', 'Ga je tijdens een vraag uit de app, dan telt die vraag niet.</p>\n  <button class="knop">Oefen met drie vragen</button>\n');
if (p.includes('<dl') || !p.includes('.week th')) throw new Error('de week is niet vervangen');
writeFileSync(join(map, 'pagina.html'), p);
/* te weinig films: hoe ver je bent, en de gouden stoel bij het importeren (daar hoort hij: snel raten geeft er geen) */
let f = lees('1-zaal/pagina-films.html');
f = f.replace(/<button class="hoofdknop">Snel raten<\/button>[\s\S]*?<p class="krijg">[^<]*<\/p>/, `<div class="lijn" aria-hidden="true"><i></i></div>
  <button class="hoofdknop">Snel raten</button>
  <button class="knop">Importeer van Letterboxd</button>
  <div class="goudvak"><span class="zst" aria-hidden="true"><span class="av">J</span><i></i></span><p>Importeer je er 50 of meer, dan krijg je een gouden stoel in al je groepen.</p></div>`);
f = vervang(f, '</style>', `.lijn { height: 4px; margin: 0 0 20px; border-radius: 4px; background: var(--kleur-vlak-2); } .lijn i { display: block; width: 62%; height: 100%; border-radius: inherit; background: var(--rang-1); }
.goudvak { display: flex; align-items: flex-end; gap: 18px; margin-top: 22px; overflow: hidden; border-bottom: 1px solid var(--kleur-lijn); text-align: left; } .goudvak p { flex: 1; align-self: center; margin: 0; padding: 8px 0; line-height: 1.35; }
.zst { position: relative; flex: none; width: 74px; height: 98px; margin-bottom: -16px; } .zst .av { position: absolute; left: 50%; top: 0; width: 46px; height: 46px; margin-left: -23px; padding-bottom: 9px; --c: var(--kleur-jij); font-size: 1.1875rem; }
.zst i { position: absolute; inset: 34px 0 0; border-radius: 18px 18px 0 0; background: var(--goud-glans), var(--goud-plooi) var(--zaal-goud); box-shadow: inset 0 1.5px var(--goud-rand), inset 0 0 0 1px var(--goud-rand-zacht); }
</style>`);
if (!f.includes('goudvak"><span')) throw new Error('de gouden stoel staat er niet op');
writeFileSync(join(map, 'pagina-films.html'), f);
console.log('4-gordijn is gemaakt');
