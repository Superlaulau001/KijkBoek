// Maakt van de foto's van de drie ontwerpen één pagina om uit te kiezen, met alle beelden erin.
// Gebruik: node keuze.mjs <map met 1-zaal/, 2-programma/ en 3-film/ (foto's van foto.mjs)> <uit.html>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [van, uit] = process.argv.slice(2), hier = fileURLToPath(new URL('.', import.meta.url)), wortel = join(hier, '../../../..');
const data = (pad, type) => `data:${type};base64,${readFileSync(pad).toString('base64')}`;
const kleur = naam => new RegExp(`--${naam}:\\s*(#[0-9A-Fa-f]{6})`).exec(readFileSync(join(wortel, 'src/styles/tokens.css'), 'utf8'))[1];
const RICHTING = [
  ['1-zaal', '1', 'De zaal', 'Je speelt in de zaal die je kent van Groepen. De vraag staat op het doek, de vier antwoorden zijn stoelen, en je gaat op één ervan zitten.'],
  ['2-programma', '2', 'Het programma', 'Letters zolang je denkt, beeld zodra je het weet. Op elk scherm is één ding echt groot.'],
  ['3-film', '3', 'De film', 'Bovenaan staat steeds een doek. Het licht erop is je tijd. Is de tijd om, dan zie je de film.']
];
const RIJ = [
  ['vraag', 'De vraag', 'Je hebt nog 6 seconden.'], ['gekozen', 'Je hebt gekozen', 'Veranderen kan niet meer, de tijd loopt door.'], ['antwoord', 'Goed', ''], ['antwoord-fout', 'Fout', ''],
  ['punten', 'Na vraag 15', ''], ['wachten', 'Vlak voor het begin', ''], ['kaart', 'De kaart bij Groepen', ''], ['pagina', 'De quizpagina op zondag', ''], ['pagina-films', 'Nog geen 50 films', 'Hier staat ook de gouden stoel.'],
  ['uitslag', 'De uitslag op donderdag', ''], ['vraag-laptop', 'Op een laptop', '']
];
const AANRADER = existsSync(join(hier, 'aanrader.html')) ? readFileSync(join(hier, 'aanrader.html'), 'utf8') : '';
const cel = (map, nr, naam, scherm, wat) => `<figure><button type="button" aria-label="${wat}, ontwerp ${nr}, groter"><img src="${data(join(van, map, scherm + '.webp'), 'image/webp')}" alt="${wat} in ontwerp ${nr}, ${naam}"></button><figcaption>${nr}</figcaption></figure>`;

writeFileSync(uit, `<!DOCTYPE html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Drie ontwerpen voor de filmquiz</title>
<style>
@font-face { font-family: Jost; src: url("${data(join(wortel, 'public/fonts/jost.woff2'), 'font/woff2')}") format("woff2"); font-weight: 100 900; }
:root { --grond: ${kleur('kleur-achtergrond')}; --vlak: ${kleur('kleur-vlak-2')}; --tekst: ${kleur('kleur-tekst')}; --zacht: ${kleur('kleur-tekst-zacht')}; --lijn: ${kleur('kleur-lijn')}; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--grond); color: var(--tekst); font: 400 18px/1.45 Jost, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
main { max-width: 1040px; margin: 0 auto; padding: 48px 20px 80px; }
h1 { font-size: 34px; line-height: 1.15; font-weight: 600; margin: 0 0 12px; text-wrap: balance; }
h2 { font-size: 24px; line-height: 1.2; font-weight: 600; margin: 0; }
p { margin: 0 0 12px; max-width: 62ch; }
.zacht { color: var(--zacht); }
.drie { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
.ideeen { margin: 32px 0 8px; } .ideeen h2 { margin-bottom: 4px; } .ideeen p { font-size: 16px; color: var(--zacht); }
.aanrader { background: var(--vlak); border-radius: 8px; padding: 20px 22px 10px; margin: 28px 0; } .aanrader h2 { margin-bottom: 8px; }
section { padding-top: 44px; } section > p { margin: 2px 0 0; color: var(--zacht); font-size: 16px; }
section .drie { margin-top: 16px; align-items: start; }
.een { grid-template-columns: 1fr; }
figure { margin: 0; } figure button { display: block; width: 100%; padding: 0; border: 1px solid var(--lijn); border-radius: 14px; overflow: hidden; background: none; cursor: zoom-in; }
figure button:focus-visible { outline: 2px solid var(--tekst); outline-offset: 2px; }
img { display: block; width: 100%; height: auto; }
figcaption { text-align: center; padding-top: 6px; font-weight: 600; }
dialog { border: 0; padding: 0; background: none; max-width: 96vw; max-height: 96vh; overflow: auto; } dialog::backdrop { background: rgb(0 0 0 / .8); }
dialog img { width: auto; max-width: 96vw; max-height: 94vh; margin: auto; border-radius: 14px; } dialog img.lang { max-height: none; width: min(420px, 96vw); }
@media (max-width: 640px) { main { padding: 28px 12px 60px; } .drie { gap: 8px; } .ideeen { grid-template-columns: 1fr; gap: 12px; } h1 { font-size: 28px; } figure button { border-radius: 8px; } }
</style></head><body><main>
<h1>Drie ontwerpen voor de filmquiz</h1>
<p>Kies er één: 1, 2 of 3. Mengen mag ook, bijvoorbeeld: spelen zoals 1, met de uitslag van 2. Tik op een scherm om het groter te zien.</p>
<p class="zacht">De films, namen en getallen zijn verzonnen. De teksten kunnen nog veranderen.</p>
${AANRADER ? `<div class="aanrader">${AANRADER}</div>` : ''}
<div class="drie ideeen">${RICHTING.map(([, nr, naam, wat]) => `<div><h2>${nr}. ${naam}</h2><p>${wat}</p></div>`).join('')}</div>
${RIJ.map(([scherm, kop, uitleg]) => `<section><h2>${kop}</h2>${uitleg ? `<p>${uitleg}</p>` : ''}<div class="drie${scherm.endsWith('-laptop') ? ' een' : ''}">${RICHTING.map(([map, nr, naam]) => cel(map, nr, naam, scherm, kop)).join('')}</div></section>`).join('\n')}
</main><dialog aria-label="Scherm, groter"><img alt=""></dialog>
<script>
const d = document.querySelector('dialog'), groot = d.querySelector('img');
document.querySelectorAll('figure button').forEach(b => b.addEventListener('click', () => { const i = b.querySelector('img'); groot.src = i.src; groot.alt = i.alt; groot.className = i.naturalHeight > i.naturalWidth * 2.5 ? 'lang' : ''; d.showModal() }));
d.addEventListener('click', () => d.close());
</script></body></html>`);
console.log(uit);
