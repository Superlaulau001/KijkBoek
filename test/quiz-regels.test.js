// De spelregels (public/spelregels.html) zijn een belofte aan de spelers: de getallen erin moeten kloppen met wat de app en de database doen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { REGELS, STAP, TIJD, VRAGEN, puntenVoor } from '../src/features/quiz/klok.js';

const html = readFileSync('public/spelregels.html', 'utf8'), taal = t => html.split(`<article data-lang="${t}">`)[1].split('</article>')[0].replace(/<[^>]+>/g, '');
const map = 'supabase/migrations/', sql = readdirSync(map).filter(f => f.endsWith('.sql')).sort().map(f => readFileSync(map + f, 'utf8')).join('\n');
/** Wat een kleine functie in de database geeft als er niets anders is ingesteld (de laatste keer dat hij gemaakt werd). */
const getal = naam => +[...sql.matchAll(new RegExp(`function intern\\.${naam}\\(\\)[^$]*\\$\\$([^$]*)\\$\\$`, 'g'))].at(-1)[1].match(/\d+/g).at(-1);

test('de spelregels noemen dezelfde getallen als de app en de database', () => {
  const films = getal('quiz_films_nodig'), minimum = getal('quiz_minimum'), sec = TIJD / 1000, stap = STAP / 1000, bonus = (puntenVoor(0) - puntenVoor(TIJD)) / sec;
  assert.equal(getal('quiz_regels'), REGELS);
  for (const s of [`Versie ${REGELS}.`, `minstens ${films} films`, `minder dan ${minimum} aanmeldingen`, `${VRAGEN} vragen met elk vier antwoorden`, `${sec} seconden`, `Elke ${stap} seconden`, `${puntenVoor(TIJD)} punten waard, plus ${bonus} punten`, `Meer dan ${puntenVoor(0)} punten`]) assert.ok(taal('nl').includes(s), s);
  for (const s of [`Version ${REGELS}.`, `at least ${films} films`, `fewer than ${minimum} people`, `${VRAGEN} questions with four answers`, `${sec} seconds`, `every ${stap} seconds`, `${puntenVoor(TIJD)} points, plus ${bonus} points`, `more than ${puntenVoor(0)} points`]) assert.ok(taal('en').includes(s), s);
});
test('en dezelfde termijnen voor de prijs', () => {
  const dagen = sql.match(/dag not between intern\.quiz_vandaag\(\) \+ (\d+) and intern\.quiz_vandaag\(\) \+ (\d+)/), week = sql.match(/quiz_eind_van_dag\(intern\.quiz_vandaag\(\) \+ (\d+)\)/)[1];
  assert.ok(taal('nl').includes(`${week} dagen om de film`) && taal('nl').includes(`minstens ${dagen[1]} en hooguit ${dagen[2]} dagen later`));
  assert.ok(taal('en').includes(`has ${week} days to tell us`) && taal('en').includes(`at least ${dagen[1]} and at most ${dagen[2]} days later`));
});
test('Apple wil dat er staat dat zij er niets mee te maken hebben', () => {
  assert.match(taal('nl'), /Apple heeft niets met de quiz te maken en is geen sponsor/); assert.match(taal('en'), /Apple has nothing to do with the quiz and is not a sponsor/);
});
test('het maximum van de groep staat er niet in: dat kan veranderen', () => assert.doesNotMatch(taal('nl') + taal('en'), /\b(100|250) (stoelen|mensen|seats|people)/));
