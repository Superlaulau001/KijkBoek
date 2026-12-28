// Breekt een migratie een app die al op iemands iPhone staat? Mensen updaten niet meteen, dus eerst komt het nieuwe erbij, en het oude gaat pas weg
// als geen app het meer gebruikt: min_versie omhoog, en dan acht weken wachten (docs/veilig-wijzigen.md).
// De app gebruikt alleen het schema public. Wat in intern gebeurt, telt dus niet mee. Gebruikt door check-regels.mjs (regel 12).
//
// Mag het toch, zet er dan een regel boven met de reden:
//   -- oude apps: de vorm blijft gelijk, er komt alleen een kolom bij
//   -- oude apps: weg sinds versie 14.2, min_versie staat daar sinds 1 maart 2027 op

/** Alles van vóór deze regel. Er was toen nog geen app in de App Store. */
export const VANAF = '20261228000000';

const N = '(?:"?public"?\\.)?"?([a-z_][a-z0-9_]*)"?', NIET_INTERN = '(?!"?(?:intern|cron|net|realtime|storage|auth|extensions|pg_temp)"?\\.)';
const SOORTEN = [
  [new RegExp(`^drop\\s+(?:table|view|materialized\\s+view|function|procedure|type|domain|sequence)\\s+(?:if\\s+exists\\s+)?${NIET_INTERN}${N}`, 'i'), 'gaat weg'],
  [/^drop\s+schema\s+(?:if\s+exists\s+)?"?(public)\b/i, 'gaat weg'],
  [new RegExp(`^alter\\s+(?:table|view|function|type)\\s+(?:if\\s+exists\\s+)?(?:only\\s+)?${NIET_INTERN}${N}[\\s\\S]*?\\b(?:rename|set\\s+schema)\\b`, 'i'), 'krijgt een andere naam'],
  [new RegExp(`^alter\\s+table\\s+(?:if\\s+exists\\s+)?(?:only\\s+)?${NIET_INTERN}${N}[\\s\\S]*?\\bdrop\\s+(?!constraint|default|not\\s+null|expression|identity)`, 'i'), 'verliest een kolom'],
  [new RegExp(`^alter\\s+table\\s+(?:if\\s+exists\\s+)?(?:only\\s+)?${NIET_INTERN}${N}[\\s\\S]*?\\balter\\s+(?:column\\s+)?"?\\w+"?\\s+(?:set\\s+data\\s+)?type\\b`, 'i'), 'krijgt een ander soort kolom'],
  [new RegExp(`^alter\\s+table\\s+(?:if\\s+exists\\s+)?(?:only\\s+)?${NIET_INTERN}${N}[\\s\\S]*?\\bset\\s+not\\s+null\\b`, 'i'), 'krijgt een verplichte kolom']
];
/** Een nieuwe kolom die verplicht is en geen standaardwaarde heeft: een oude app stuurt hem niet mee. */
const VERPLICHT = new RegExp(`^alter\\s+table\\s+(?:if\\s+exists\\s+)?(?:only\\s+)?${NIET_INTERN}${N}`, 'i');

/** De opdrachten in een migratie, zonder commentaar en zonder wat er in een functie staat. → [{regel, tekst, boven: het commentaar er vlak boven}] */
export function opdrachten(sql) {
  const uit = []; let i = 0, regel = 1, tekst = '', begin = 0, boven = [], leeg = 0;
  const erbij = s => { if (!tekst.trim() && s.trim()) begin = regel; tekst += s };
  while (i < sql.length) {
    const rest = sql.slice(i, i + 80), dollar = /^\$[a-z_]*\$/i.exec(rest);
    let stuk;
    if (rest.startsWith('--')) { stuk = /^--[^\n]*/.exec(sql.slice(i))[0]; if (!tekst.trim()) { boven.push(stuk.slice(2).trim()); leeg = 0 } }
    else if (rest.startsWith('/*')) { const e = sql.indexOf('*/', i + 2); stuk = sql.slice(i, e < 0 ? sql.length : e + 2) }
    else if (dollar) { const e = sql.indexOf(dollar[0], i + dollar[0].length); stuk = sql.slice(i, e < 0 ? sql.length : e + dollar[0].length); erbij("''") }
    else if (rest[0] === "'") { stuk = /^'(?:[^']|'')*'?/.exec(sql.slice(i))[0]; erbij("''") }
    else if (rest[0] === ';') { stuk = ';'; if (tekst.trim()) uit.push({ regel: begin, tekst: tekst.trim(), boven: boven.join(' ') }); tekst = ''; boven = [] }
    else { stuk = rest[0]; erbij(stuk); if (stuk === '\n' && !tekst.trim() && ++leeg > 1) boven = [] }   // een witregel: het commentaar hoort er niet meer bij
    regel += stuk.split('\n').length - 1; i += stuk.length;
  }
  if (tekst.trim()) uit.push({ regel: begin, tekst: tekst.trim(), boven: boven.join(' ') });
  return uit;
}

/** Wat kan er een oude app breken? → [{regel, naam, wat}]; leeg als het goed is, of als er een reden boven staat. */
export function brekend(sql) {
  const uit = [];
  for (const { regel, tekst, boven } of opdrachten(sql)) {
    if (/oude apps:\s*\S.{14,}/i.test(boven)) continue;
    const gevonden = SOORTEN.map(([p, wat]) => [p.exec(tekst), wat]).find(([m]) => m);
    if (gevonden) { uit.push({ regel, naam: gevonden[0][1], wat: gevonden[1] }); continue }
    const m = VERPLICHT.exec(tekst);
    if (m && tekst.split(/,(?![^(]*\))/).some(d => /\badd\s+(?!constraint|check|unique|primary|foreign|exclude)/i.test(d) && /\bnot\s+null\b/i.test(d) && !/\b(default|generated)\b/i.test(d))) {
      uit.push({ regel, naam: m[1], wat: 'krijgt een verplichte kolom zonder standaardwaarde' });
    }
  }
  return uit;
}
