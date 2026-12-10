// Met welk Supabase-project praat de app? Eén plek, ook gebruikt voor de Content-Security-Policy (tools/pwa-plugin.js).
// De publishable keys mogen in de app (en in git): ze zijn openbaar en geven alleen wat RLS toestaat.
// De secret keys en de databasewachtwoorden horen hier NOOIT: die staan alleen in .env.
//
// Twee projecten, allebei in Frankfurt (EU):
// - test: kijkboek-test, om in te testen (tools/rls-test.mjs en db-test.mjs gebruiken altijd dit project);
// - echt: het project voor echt gebruik. De app gaat daarheen in plan-fase1-vervolg A4, pas na A3 (migraties, config
//   en functie op het echte project, met akkoord van Laurens).
export const PROJECTEN = Object.freeze({
  test: Object.freeze({ naam: 'kijkboek-test', ref: 'ozdkidllkamoddzpiedu', url: 'https://ozdkidllkamoddzpiedu.supabase.co', key: 'sb_publishable_QTw_tq8Qv3JsTsRmouxm9Q_J0rrzjVj' }),
  echt: Object.freeze({ naam: 'kijkboek', ref: 'ksqfctahbxokhbykkuwu', url: 'https://ksqfctahbxokhbykkuwu.supabase.co', key: 'sb_publishable_93OWPHIj-xcOUWzO4myrNA_5inq199i' })
});

/** Het project van de app: het echte project (sinds A4, 10 december). Tests (rls:test, db:test) blijven op PROJECTEN.test. */
export const SUPABASE = PROJECTEN.echt;
