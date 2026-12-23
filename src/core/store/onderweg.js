// Viel de verbinding weg terwijl er iets onderweg was, dan weet het toestel niet of het is aangekomen. Dat gebeurt makkelijk: je logt een film en vergrendelt
// meteen je telefoon. Hij stuurde het de volgende keer gewoon nog eens. Had je die kijkbeurt intussen op je laptop weggehaald, of er een review bij geschreven,
// dan won de oude versie van je telefoon. Een herhaling is geen nieuwe aankomst: daarom eerst kijken wat de server heeft. Alleen sync.js gebruikt dit.
//
// In de cursors, onder 'onderweg':
//   brok      {store, op, rijen: [[id, updated_at]]}: wat er nu weggaat, en wanneer (op: in ms, op de klok van de server)
//   verschil  hoeveel de klok van de server voorloopt op die van het toestel (die kan verkeerd staan)
//   gezien    per store de laatste servertijd die een eigen brok terugkreeg: verder terug hoeven we niet te kijken
import { TABELLEN, SLEUTEL, vanServer } from './servervorm.js';
import { bijOphalen } from './samenvoegen.js';
import { alleRijen } from './ophalen.js';

const laatste = tijden => tijden.reduce((m, t) => (t && t > m ? t : m), '');   // servertijden zijn als tekst te vergelijken

/** Vlak voor het versturen: opschrijven wat er weggaat. → klaar(terug): het antwoord is binnen, en op het toestel verwerkt */
export function gaatWeg(cursors, store, records) {
  const was = cursors.get('onderweg') || {}, begin = Date.now();
  cursors.set('onderweg', { ...was, brok: { store, op: begin + (was.verschil || 0), rijen: records.map(r => [r.id, r.updated_at]) } });
  return terug => {
    const tijd = laatste(terug.map(r => r.updated_at));
    // gerekend vanaf het versturen, niet vanaf het antwoord: dat leest een telefoon die in slaap viel soms pas uren later
    cursors.set('onderweg', tijd ? { verschil: Date.parse(tijd) - begin, gezien: { ...was.gezien, [store]: tijd } } : { ...was, brok: undefined });
  };
}

/** Het begin van een ronde: was er nog iets onderweg? Heeft de server van zo'n record een versie van ná het versturen, dan is dat de onze, of een latere van
 *  een ander toestel. Die telt. Zo niet, dan kwam het niet aan en gaat het gewoon mee met deze ronde. Wat je hier sindsdien weer veranderde, gaat ook mee.
 *  → hoeveel records de versie van de server kregen */
export async function zekerWeten({ lokaal, server, cursors }) {
  const { brok, ...rest } = cursors.get('onderweg') || {}; if (!brok) return 0;
  const { store, op, rijen } = brok, tabel = TABELLEN[store], sl = SLEUTEL[store], versie = new Map(rijen), open = r => r.dirty && versie.get(r.id) === r.updated_at;
  let n = 0;
  if ((await lokaal.alle(store)).some(open)) {
    const sinds = laatste([(cursors.get(tabel) || {}).at, (rest.gezien || {})[store]]) || null;
    const daar = new Map((await alleRijen(server, tabel, sinds)).filter(r => Date.parse(r.updated_at) >= op).map(r => [sl ? r[sl] : r.id, r]));
    if (daar.size) await lokaal.rij(async () => {
      const schrijf = [], weg = [];
      for (const r of (await lokaal.alle(store)).filter(open)) {
        const s = daar.get(sl ? r[sl] : r.id); if (!s) continue;
        const uit = bijOphalen(store, { ...r, dirty: 0 }, vanServer(store, s)); schrijf.push(uit.record); if (uit.weg) weg.push(uit.weg);
      }
      n = schrijf.length; if (n) await lokaal.wissel({ schrijf: { [store]: schrijf }, weg: { [store]: weg } });
    });
  }
  cursors.set('onderweg', rest);
  return n;
}
