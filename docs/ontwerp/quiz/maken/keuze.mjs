// Maakt één pagina van de ontwerpen: bovenaan ontwerp 4 (dat gebouwd wordt) met een speelbare proef, daaronder 1 tot en met 3 om te vergelijken.
// Alle beelden zitten erin, dus het bestand werkt overal. Gebruik: node keuze.mjs <map met de foto's van foto.mjs, per ontwerp een map> <uit.html>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [van, uit] = process.argv.slice(2), ontwerpen = fileURLToPath(new URL('..', import.meta.url)), wortel = join(ontwerpen, '../../..');
const data = (pad, type) => `data:${type};base64,${readFileSync(pad).toString('base64')}`;
const tokens = readFileSync(join(wortel, 'src/styles/tokens.css'), 'utf8'), kleur = naam => new RegExp(`--${naam}:\\s*(#[0-9A-Fa-f]{6})`).exec(tokens)[1];
const LETTER = `@font-face { font-family: Jost; src: url("${data(join(wortel, 'docs/ontwerp/letters/jost.woff2'), 'font/woff2')}") format("woff2"); font-weight: 100 900; }`;

/** Een schets met alles erin: de opmaak, de letter en de beelden. */
function inEen(naam) {
  const stijl = readFileSync(join(ontwerpen, 'stijl.css'), 'utf8').replace(/@import[^;]*;/, '').replace(/@font-face \{[^}]*\}/g, '');
  let html = readFileSync(join(ontwerpen, naam), 'utf8').replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${tokens.replace(/\/\*[\s\S]*?\*\//g, '')}\n${LETTER}\n${stijl}</style>`);
  // in een script staat het pad als '../../beeld/' + naam + '.webp': zet daar de beelden zelf in
  const beelden = {}; for (const [, b] of html.matchAll(/["']([ab]-[a-z]+)["']/g)) beelden[b] = data(join(ontwerpen, '../beeld', b + '.webp'), 'image/webp');
  html = html.replace(`src="../../beeld/' + beeld + '.webp"`, () => `src="' + BEELD[beeld] + '"`).replace('<script>', () => `<script>const BEELD = ${JSON.stringify(beelden)};`);
  if (html.includes('../../beeld')) throw new Error('er staat nog een los beeld in ' + naam);
  return html;
}
const attr = s => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

const VIER = [['wachten', 'Vlak voor het begin'], ['vraag', 'De vraag'], ['gekozen', 'Je hebt gekozen'], ['antwoord', 'Goed'], ['antwoord-fout', 'Fout'], ['punten', 'Na vraag 15'], ['kaart', 'De kaart bij Groepen'], ['pagina-films', 'Nog geen 50 films'], ['uitslag', 'De uitslag op donderdag']];
const DRIE = [['1-zaal', '1', 'De zaal', 'De vier antwoorden zijn stoelen, en je gaat op één ervan zitten. Leuk, maar lange filmtitels lees je er langzamer.'], ['2-programma', '2', 'Het programma', 'Vooral letters. Op elk scherm is één ding echt groot.'], ['3-film', '3', 'De film', 'Het licht op het doek is je tijd. Daarna zie je de film.']];
const RIJ = [['vraag', 'De vraag'], ['antwoord', 'Goed'], ['wachten', 'Vlak voor het begin'], ['kaart', 'De kaart bij Groepen'], ['pagina', 'De quizpagina op zondag'], ['uitslag', 'De uitslag op donderdag']];
const foto = (map, scherm, wat) => `<button type="button" aria-label="${wat}, groter"><img src="${data(join(van, map, scherm + '.webp'), 'image/webp')}" alt="${wat}"></button>`;

writeFileSync(uit, `<!DOCTYPE html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Het ontwerp van de filmquiz</title>
<style>
${LETTER}
:root { --grond: ${kleur('kleur-achtergrond')}; --vlak: ${kleur('kleur-vlak-2')}; --tekst: ${kleur('kleur-tekst')}; --zacht: ${kleur('kleur-tekst-zacht')}; --lijn: ${kleur('kleur-lijn')}; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--grond); color: var(--tekst); font: 400 18px/1.45 Jost, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
main { max-width: 1040px; margin: 0 auto; padding: 48px 20px 80px; }
h1 { margin: 0 0 12px; font-size: 34px; line-height: 1.15; font-weight: 600; text-wrap: balance; } h2 { margin: 0 0 10px; font-size: 26px; line-height: 1.2; font-weight: 600; } h3 { margin: 40px 0 12px; font-size: 21px; font-weight: 600; }
p, li { max-width: 60ch; } p { margin: 0 0 12px; } ul { margin: 0; padding-left: 1.1em; } li { margin-bottom: 8px; } .zacht { color: var(--zacht); }
.eerst { display: grid; grid-template-columns: 340px minmax(0, 1fr); gap: 48px; align-items: center; margin: 36px 0 56px; }
iframe { display: block; width: 100%; aspect-ratio: 390 / 800; border: 1px solid var(--lijn); border-radius: 28px; background: var(--grond); }
.drie { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 28px 20px; align-items: start; }
figure { margin: 0; } button { display: block; width: 100%; padding: 0; border: 1px solid var(--lijn); border-radius: 14px; overflow: hidden; background: none; cursor: zoom-in; } button:focus-visible { outline: 2px solid var(--tekst); outline-offset: 2px; }
img { display: block; width: 100%; height: auto; } figcaption { padding-top: 8px; font-size: 16px; line-height: 1.3; }
.breed { margin-top: 28px; } .lang { display: grid; grid-template-columns: minmax(0, 1fr) 2fr; gap: 20px; margin-top: 28px; align-items: start; }
.oud { margin-top: 72px; padding-top: 40px; border-top: 1px solid var(--lijn); } .namen { margin-top: 28px; } .namen h3 { margin: 0 0 4px; } .namen p { font-size: 16px; line-height: 1.4; color: var(--zacht); }
dialog { border: 0; padding: 0; background: none; max-width: 96vw; max-height: 96vh; overflow: auto; } dialog::backdrop { background: rgb(0 0 0 / .8); }
dialog img { width: auto; max-width: 96vw; max-height: 94vh; margin: auto; border-radius: 14px; } dialog img.hoog { max-height: none; width: min(420px, 96vw); }
@media (max-width: 760px) { main { padding: 28px 14px 60px; } h1 { font-size: 28px; } .eerst { grid-template-columns: 1fr; gap: 24px; margin: 24px 0 40px; } iframe { max-width: 390px; margin: 0 auto; } .drie { gap: 20px 8px; } .lang { grid-template-columns: 1fr; } figcaption { font-size: 14px; } button { border-radius: 8px; } }
</style></head><body><main>
<h1>Zo gaat de filmquiz eruitzien</h1>
<p>Dit ontwerp ben ik nu aan het bouwen. Wil je iets anders, zeg het dan gerust: het uiterlijk staat los van de rest.</p>
<div class="eerst"><iframe title="Speel drie vragen" srcdoc="${attr(inEen('4-gordijn/speel.html'))}"></iframe>
<div><h2>Speel drie vragen</h2><ul>
<li>Het gordijn is de klok. Het gaat open bij de vraag en is dicht als je tijd om is.</li><li>Daarna gaat het open en zie je de film waar de vraag over ging.</li><li>De vier antwoorden blijven steeds op dezelfde plek, bij je duim.</li><li>Goed is wit met een vinkje. Jouw keuze herken je aan je eigen hoofd.</li></ul>
<p class="zacht" style="margin-top:18px">Let vooral op het rood: is het rustig genoeg als het beweegt? De films, namen en getallen zijn verzonnen.</p></div></div>
<h2>Alle schermen</h2>
<div class="drie">${VIER.map(([s, wat]) => `<figure>${foto('4-gordijn', s, wat)}<figcaption>${wat}</figcaption></figure>`).join('')}</div>
<div class="lang"><figure>${foto('4-gordijn', 'pagina', 'De quizpagina op zondag')}<figcaption>De quizpagina op zondag</figcaption></figure><figure>${foto('4-gordijn', 'vraag-laptop', 'Op een laptop')}<figcaption>Op een laptop, met de toetsen 1 tot en met 4</figcaption></figure></div>
<div class="oud"><h2>De drie ontwerpen waar dit uit komt</h2><p>Uit elk heb ik het beste gehaald. Vind je er een helemaal beter, noem dan het nummer.</p>
<div class="drie namen">${DRIE.map(([, nr, naam, wat]) => `<div><h3>${nr}. ${naam}</h3><p>${wat}</p></div>`).join('')}</div>
${RIJ.map(([s, wat]) => `<h3>${wat}</h3><div class="drie">${DRIE.map(([map, nr, naam]) => `<figure>${foto(map, s, `${wat} in ontwerp ${nr}, ${naam}`)}<figcaption>${nr}</figcaption></figure>`).join('')}</div>`).join('\n')}</div>
</main><dialog aria-label="Scherm, groter"><img alt=""></dialog>
<script>
const d = document.querySelector('dialog'), groot = d.querySelector('img');
document.querySelectorAll('figure button').forEach(b => b.addEventListener('click', () => { const i = b.querySelector('img'); groot.src = i.src; groot.alt = i.alt; groot.className = i.naturalHeight > i.naturalWidth * 2.5 ? 'hoog' : ''; d.showModal() }));
d.addEventListener('click', () => d.close());
</script></body></html>`);
console.log(uit);
