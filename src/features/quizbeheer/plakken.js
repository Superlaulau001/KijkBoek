// Van een stuk geplakte tekst naar quizvragen. De vorm staat in docs/quizvragen-maken.md:
//   Vraag 1: …   A: …   B: …   C: …   D: …   Film: …   Bron: …   Niveau: …      (elk op een eigen regel, het goede antwoord is A)
// Onderweg (chat, mail, notitie) gaat er van alles mis: lege regels verdwijnen of komen erbij, er komen streepjes, sterretjes of een '>' voor, een lange
// regel breekt af, of alles komt achter elkaar te staan. Dat maakt hier niet uit. Wat we niet begrijpen, laten we niet stil vallen: dat staat in `over` of
// `mis`. Of een vraag klopt (te lang, dubbel) kijkt keuring.js na. Alleen tekst, geen scherm.
import { norm } from '../../core/format.js';
import { LETTERS, legeVraag, net } from './keuring.js';

// ---------- een regel herkennen ----------
// 'Vraag 7: …', 'Vraag 7 van 15', 'Vraag 7 (Alien, moeilijk)', 'V7. …'. De groepen: het nummer, wat er tussen haakjes staat, het leesteken, de rest.
const VRAAG = /^(?:vraag|question)\s*(\d{1,2})?(?:\s*(?:\/|van|of)\s*\d{1,2})?\s*(?:\(([^)]{1,60})\))?\s*([:.)\]–—-]*)\s*(.*)$/i;
const KORT = /^[VQ]\s?(\d{1,2})\s*()([:.)])\s*(.*)$/;
const NUMMER = /^(\d{1,2})\s*[.):\]]\s+(.*)$/;   // '7. In welke stad …'
// 'A: …', 'a) …', maar niet 'A.I.' of 'E.T.'
const ANTWOORD = /^(?:antwoord\s+|answer\s+)?\(?([A-F])\s*(?:[:)\]]\s*|\.(?!\s*[A-Z]\.)\s*|\s[–—-]\s+)(.*)$/i;
const LABELS = [
  ['goed', /^(?:(?:het )?(?:goede|juiste|correcte) antwoord|goed|juist|correct(?: answer)?|antwoord|answer)\s*:\s*(.*)$/i],
  ['film', /^(?:film|filmtitel|titel|title)\s*:\s*(.*)$/i], ['bron', /^(?:bron|bronnen|source|sources)\s*:\s*(.*)$/i],
  ['niveau', /^(?:niveau|moeilijkheid|moeilijkheidsgraad|level|difficulty)\s*:\s*(.*)$/i]
];
const NIVEAU = [['makkelijk', /makkelijk|easy/i], ['gemiddeld', /gemiddeld|normaal|medium/i], ['moeilijk', /moeilijk|lastig|hard|difficult/i]];
const niveauVan = s => NIVEAU.find(([, x]) => x.test(s))?.[0] || null;
const GOED = /^[✓✔✅☑]\uFE0F?\s*|\s*(?:[✓✔✅☑]\uFE0F?|[([](?:goed|juist|correct)[)\]])$/i;   // 'Los Angeles (goed)'

/** Wat voor regel is dit? → {soort, rest, …} of null. metWoord: ergens staat 'Vraag 1', dus een los '1.' is dan een antwoord en geen vraag. */
function herken(r, metWoord) {
  const v = VRAAG.exec(r) || KORT.exec(r), [, nr, haakjes = '', punt, rest] = v || [];
  // 'Vraag 7 is misschien te moeilijk' is geen vraag, en 'Vraag 7 Hoe heet de hond?' wel
  if (v && (nr || punt) && (punt || !rest || /^["“‘'\p{Lu}\d].*\?$/u.test(rest))) return { soort: 'vraag', nr: nr ? +nr : null, haakjes, rest };
  const a = ANTWOORD.exec(r); if (a) return { soort: 'antwoord', i: a[1].toUpperCase().charCodeAt(0) - 65, rest: a[2] };
  for (const [soort, x] of LABELS) { const m = x.exec(r); if (m) return { soort, rest: m[1] } }
  const n = NUMMER.exec(r); if (!n) return null;
  if (!metWoord) return { soort: 'vraag', nr: +n[1], haakjes: '', rest: n[2] };
  return +n[1] <= 4 ? { soort: 'antwoord', i: n[1] - 1, rest: n[2] } : null;
}

// ---------- de tekst schoonmaken ----------
const BEGIN = /^["'“”„‘’«]?(?:vraag|question)\s*\d/i, ACHTER_ELKAAR = / +(?=(?:\*\*)?(?:Vraag|Question) \d{1,2} ?[:.)(])/;
const CHAT = /^\[?\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4},? \d{1,2}[:.]\d\d(?:[:.]\d\d)?\]?(?: -)? [^:]{1,40}: /;     // '[21-12-2026, 20:04] Laurens: '
const PUNT = /^(?:>+|#+(?=\s|$)|[-*•·●○▪‣◦–—](?=\s))\s*/;
/** Regels, zonder tekens die je niet ziet, en zonder wie het in een chat stuurde. Staan er vragen achter elkaar, dan elk op een eigen regel. */
const regelsVan = tekst => String(tekst ?? '').replace(/\r\n?|[\u0085\u2028\u2029]/g, '\n').split('\n').flatMap(r => net(r).replace(CHAT, '').split(ACHTER_ELKAAR));
/** *Cursief*, maar een sterretje midden in een woord hoort erbij: 'M*A*S*H', ook als die titel zelf cursief is. */
const CURSIEF = /(^|[^\p{L}\p{N}*\\])\*([^*\s](?:(?:[^*]|\*(?=[\p{L}\p{N}]))*[^*\s])?)\*(?![\p{L}\p{N}*])/gu;
/** Geen vet, cursief of code (ook niet de regel '```text' erboven), en van een link de tekst en het adres. */
const zonderOpmaak = r => r.replace(/^[>\s]*`{3,}[\w-]*$/, '').replace(/：/g, ':').replace(/\*\*|__|`+/g, '').replace(CURSIEF, '$1$2').replace(/\\([*_])/g, '$1')
  .replace(/\[([^\]]+)\]\((\S+)\)/g, '$1 $2').trim();
/** Een regel zonder '- ', '> ' of '# ' ervoor. punt = er stond een opsommingsteken. */
function kaal(regel) {
  let r = zonderOpmaak(regel), punt = false;
  for (let m; (m = PUNT.exec(r));) { punt ||= !/[>#]/.test(m[0]); r = r.slice(m[0].length) }
  const q = /^["'“”„‘’«](.*)$/.exec(r);
  if (q && (BEGIN.test(r) || ANTWOORD.test(q[1]))) r = q[1].replace(/["'“”‘’»]$/, '');   // de hele regel tussen aanhalingstekens
  return { tekst: /^[-–—_=*~•·●○▪‣◦]*$/.test(r) ? '' : r, punt };
}
const metLabel = r => ANTWOORD.test(r) || LABELS.some(([, x]) => x.test(r));
/** Staan A, B, C en D achter elkaar op één regel, of staan de film en de bron achter D, dan elk op een eigen regel. */
function losser(regel) {
  const plek = []; let vanaf = 0;
  for (const l of LETTERS) {
    const m = new RegExp(`(?:^|\\s)${l}[:.)]\\s`).exec(regel.slice(vanaf)); if (!m) break;
    plek.push(vanaf + m.index); vanaf += m.index + m[0].length - 1;
  }
  const delen = plek.length === LETTERS.length ? [regel.slice(0, plek[0]), ...plek.map((p, i) => regel.slice(p, plek[i + 1]))] : [regel];
  return delen.flatMap(d => (metLabel(d.trim()) ? d.split(/\s+(?=(?:Goed|Film|Bron|Niveau):\s)/) : [d])).map(d => d.trim()).filter(Boolean);
}

// ---------- lezen ----------
/** Leest regel voor regel. veld = waar een afgebroken regel bij hoort ('vraag', 0–3, 'film', 'bron' of null). los = de laatste regel ging naar over:
 *  misschien was dat een vraag die zijn nummer kwijt is. */
function lezer(metWoord) {
  const vragen = [], over = [], mis = []; let v = null, veld = null, los = false;
  const fout = (wat, meer) => mis.push({ v, wat, ...meer }), opzij = r => { over.push(r); los = true };
  function begin({ nr, rest, haakjes }) {
    v = { ...legeVraag(), nr, vraag: rest }; vragen.push(v); veld = 'vraag'; los = false;
    // 'Vraag 3 (Alien, moeilijk)'
    for (const x of haakjes.split(',').map(s => s.trim()).filter(Boolean)) if (niveauVan(x)) v.niveau = niveauVan(x); else v.film ||= x;
  }
  function antwoord(i, tekst) {
    if (i >= LETTERS.length || v.antwoorden[i]) { fout(i >= LETTERS.length ? 'teVeel' : 'tweeKeer', { letter: 'ABCDEF'[i], tekst }); veld = null; return }
    if (GOED.test(tekst)) { tekst = tekst.replace(GOED, ''); (v.vinkjes ||= []).push(i + 1) }
    v.antwoorden[i] = tekst; veld = i;
  }
  function vervolg(r, { wit, punt }) {
    const leeg = v ? v.antwoorden.indexOf('') : -1;
    if (v?.vraag && punt && leeg >= 0) return antwoord(leeg, r);                 // antwoorden zonder letter, met een streepje ervoor
    if (veld === null || (wit && v[veld] !== '')) return opzij(r);               // na een lege regel begint iets nieuws
    if (typeof veld === 'number') v.antwoorden[veld] = `${v.antwoorden[veld]} ${r}`.trim(); else v[veld] = `${v[veld]} ${r}`.trim();
  }
  function regel(r, waar) {
    const l = herken(r, metWoord);
    if (l?.soort === 'vraag') return begin(l);
    if (l?.soort === 'antwoord' && l.i === 0 && (!v || v.antwoorden[0])) begin({ nr: null, rest: los ? over.pop() : '', haakjes: '' });   // het nummer viel weg
    if (!v) return opzij(r);
    if (!l) return vervolg(r, waar);
    los = false;
    if (l.soort === 'antwoord') return antwoord(l.i, l.rest);
    if (l.soort === 'niveau') { v.niveau = niveauVan(l.rest); if (!v.niveau && l.rest) fout('niveau', { tekst: l.rest }) } else v[l.soort] = l.rest;
    veld = l.soort === 'niveau' || l.soort === 'goed' ? null : l.soort;
  }
  return { regel, vragen, over, mis };
}
/** Welk antwoord is goed? Gewoon A, tenzij er iets anders bij staat ('Goed: B', 'Goed: Chicago' of een vinkje). 0 = er staat iets wat we niet begrijpen. */
function goedVan({ goed, vinkjes = [], antwoorden }) {
  if (typeof goed !== 'string' || !goed) return vinkjes.length > 1 ? 0 : vinkjes[0] || 1;
  const tekst = goed.toLowerCase(), i = antwoorden.findIndex(a => a && a.toLowerCase() === tekst), m = /^\(?([a-d])(?:[).:\s]|$)/.exec(tekst);
  return i >= 0 ? i + 1 : m ? 'abcd'.indexOf(m[1]) + 1 : 0;
}
/**
 * → {vragen: [{nr, vraag, antwoorden: [4], goed, filmId: null, film, bron, niveau}], echt, mis, over, mist}
 * nr = het nummer in de tekst (echt), of de plek als daar geen of rare nummers staan. mis = wat er bij het lezen misging: [{nr, wat, letter?, tekst}].
 * over = regels die nergens bij horen. mist = nummers die in de rij ontbreken.
 */
export function leesVragen(tekst) {
  const regels = regelsVan(tekst).map(kaal), l = lezer(regels.some(r => BEGIN.test(r.tekst)));
  let wit = false;
  for (const { tekst: r, punt } of regels) { if (!r) wit = true; else losser(r).forEach((deel, i) => { l.regel(deel, { wit, punt: punt && !i }); wit = false }) }
  // 'Vraag 7: deze is lastig' in de tekst eromheen is een opmerking, als er ook een echte vraag 7 is
  const opmerking = v => !v.antwoorden.some(Boolean) && l.vragen.some(x => x !== v && x.nr === v.nr && x.antwoorden.some(Boolean));
  const vragen = l.vragen.filter(v => !opmerking(v)), over = [...l.over, ...l.vragen.filter(opmerking).map(v => v.vraag).filter(Boolean)];
  const nrs = vragen.map(v => v.nr), echt = nrs.length > 0 && nrs.every((n, i) => n > (nrs[i - 1] || 0));
  if (!echt) vragen.forEach((v, i) => { v.nr = i + 1 });
  const mist = echt ? Array.from({ length: nrs[nrs.length - 1] - nrs[0] }, (_, i) => nrs[0] + i).filter(n => !nrs.includes(n)) : [];
  const mis = l.mis.map(({ v, ...m }) => ({ nr: v.nr, ...m }));
  return { vragen: vragen.map(({ vinkjes, ...v }) => ({ ...v, goed: goedVan({ ...v, vinkjes }) })), echt, mis, over, mist };
}

// ---------- over welke film? ----------
/** Een titel om te vergelijken: zonder het jaartal en zonder lidwoord ('Matrix, The' = 'The Matrix'). */
const kaleTitel = s => norm(String(s ?? '').replace(/\(\d{4}\)/, '')).replace(/^(?:the|an?|de|het|een) (.+)$/, '$1').replace(/^(.+) (?:the|an?|de|het|een)$/, '$1');
/** Het nummer van de film met deze titel, of null. films = [{id, titels}] van deze week. Alleen precies dezelfde: 'Alien 3' is niet Alien. */
export function filmBij(titel, films) {
  const zoek = kaleTitel(titel), heet = f => f.titels.some(x => x && kaleTitel(x) === zoek); return (zoek && films.find(heet)?.id) || null;
}
