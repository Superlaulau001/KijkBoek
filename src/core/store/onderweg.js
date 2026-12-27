// Viel de verbinding weg terwijl er iets onderweg was, dan weet het toestel niet of het is aangekomen. Dat gebeurt makkelijk: je logt een film en vergrendelt
// meteen je telefoon. Hij stuurde het de volgende keer gewoon nog eens. Had je die kijkbeurt intussen op je laptop weggehaald, of er een review bij geschreven,
// dan won de oude versie van je telefoon. Een herhaling is geen nieuwe aankomst: daarom eerst kijken wat de server heeft. Alleen sync.js gebruikt dit.
//
// Hoe weet hij dat? Elk verzoek krijgt een willekeurig nummer mee (bon). De server bewaart per toestel het laatste dat aankwam (migratie 42), en daar vragen we
// naar. Kent de server dat nog niet, dan schatten we het met de klok: een versie van ná het versturen telt als aangekomen. Dat klopt meestal, niet altijd.
//
// In de cursors, onder 'toestel' het nummer van dit toestel (alleen voor de bonnen), en onder 'onderweg':
//   brok      {store, op, rijen: [[id, updated_at, bon]]}: wat er nu weggaat, en wanneer (op: in ms, op de klok van de server). bon: true = zeker aangekomen
//   verschil  hoeveel de klok van de server voorloopt op die van het toestel (die kan verkeerd staan)
//   gezien    per store de laatste servertijd die een eigen brok terugkreeg: verder terug hoeven we niet te kijken
import { TABELLEN, SLEUTEL, vanServer } from './servervorm.js';
import { bijOphalen } from './samenvoegen.js';
import { alleRijen } from './ophalen.js';

/** Zo lang bewaart de server het laatste nummer van een toestel (de cron van migratie 42). Daarna zegt 'niets bekend' niets meer. */
export const BON_DAGEN = 90;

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

function toestelVan(cursors) { const t = cursors.get('toestel') || crypto.randomUUID(); if (!cursors.get('toestel')) cursors.set('toestel', t); return t }

/** Eén verzoek met de records `ids` uit het brok dat nu weggaat: stuur({toestel, bon}). Weigert de server iets, dan gaat het brok in stukken (sync.js), en die
 *  krijgen elk een eigen nummer. De server onthoudt alleen het laatste, dus van een stuk dat al antwoord kreeg schrijven we dat hier op. */
export async function metBon(cursors, ids, stuur) {
  const bon = crypto.randomUUID(), toestel = toestelVan(cursors), mee = new Set(ids);
  const zet = v => { const o = cursors.get('onderweg'); if (o?.brok) cursors.set('onderweg', { ...o, brok: { ...o.brok, rijen: o.brok.rijen.map(r => (mee.has(r[0]) ? [r[0], r[1], v] : r)) } }) };
  zet(bon); const uit = await stuur({ toestel, bon });
  if (((cursors.get('onderweg') || {}).brok?.rijen || []).length > mee.size) zet(true);
  return uit;
}

/** Het begin van een ronde: was er nog iets onderweg? Kwam het aan, dan heeft de server onze versie, of een latere van een ander toestel. Die telt.
 *  Zo niet, dan gaat het gewoon mee met deze ronde. Wat je hier sindsdien weer veranderde, gaat ook mee.
 *  → hoeveel records de versie van de server kregen */
export async function zekerWeten({ lokaal, server, cursors }) {
  const { brok, ...rest } = cursors.get('onderweg') || {}; if (!brok) return 0;
  const { store, op, rijen } = brok, tabel = TABELLEN[store], sl = SLEUTEL[store], versie = new Map(rijen.map(r => [r[0], r[1]])), open = r => r.dirty && versie.get(r.id) === r.updated_at;
  let n = 0; const wacht = (await lokaal.alle(store)).filter(open), bon = new Map(rijen.map(r => [r[0], r[2]]));
  const vraag = server.laatsteBon && wacht.some(r => typeof bon.get(r.id) === 'string'), kwam = vraag ? await server.laatsteBon(cursors.get('toestel')) : null;
  const weet = kwam || (kwam === '' && Date.now() + (rest.verschil || 0) - op < BON_DAGEN * 864e5);
  /** true of false: we weten het zeker. null: schatten */
  const aan = id => { const b = bon.get(id); return b === true ? true : b && weet ? b === kwam : null };
  if (wacht.some(r => aan(r.id) !== false)) {
    const sinds = laatste([(cursors.get(tabel) || {}).at, (rest.gezien || {})[store]]) || null;
    const daar = new Map((await alleRijen(server, tabel, sinds)).map(r => [sl ? r[sl] : r.id, r]));
    if (daar.size) await lokaal.rij(async () => {
      const schrijf = [], weg = [];
      for (const r of (await lokaal.alle(store)).filter(open)) {
        const s = daar.get(sl ? r[sl] : r.id), a = aan(r.id); if (!s || a === false || (a === null && Date.parse(s.updated_at) < op)) continue;
        const uit = bijOphalen(store, { ...r, dirty: 0 }, vanServer(store, s)); schrijf.push(uit.record); if (uit.weg) weg.push(uit.weg);
      }
      n = schrijf.length; if (n) await lokaal.wissel({ schrijf: { [store]: schrijf }, weg: { [store]: weg } });
    });
  }
  cursors.set('onderweg', rest);
  return n;
}
