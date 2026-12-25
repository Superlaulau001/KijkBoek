// Gereedschap voor proeven die een half jaar aan quizweken naleven (quizspeler-gelijk.mjs): toeval dat na te spelen is, en de klok van de nagebootste
// database (echtebase.mjs) in eigen hand.

/** Willekeurig, maar met hetzelfde begin steeds hetzelfde: dan is een verschil na te spelen. */
export function dobbel(zaad) {
  const gooi = () => ((zaad = (zaad * 1103515245 + 12345) % 2147483648) / 2147483648);
  return { gooi, kies: l => l[Math.floor(gooi() * l.length)], kans: p => gooi() < p, tussen: (a, b) => a + Math.floor(gooi() * (b - a + 1)) };
}

/** Laat now() en clock_timestamp() eerst kijken of wij een tijd gezet hebben. → zet(ms): zo laat is het vanaf nu op de server */
export async function eigenKlok(db) {
  await db.exec('set allow_system_table_mods = on');
  for (const [f, anders] of [['now', 'transaction_timestamp'], ['clock_timestamp', 'statement_timestamp']]) {
    await db.exec(`create or replace function pg_catalog.${f}() returns timestamptz language sql stable parallel safe
      as $f$select coalesce(nullif(current_setting('nep.nu', true), '')::timestamptz, ${anders}())$f$`);
  }
  return ms => db.query(`select set_config('nep.nu', $1, false)`, [new Date(ms).toISOString()]);
}
