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

/**
 * Alleen op de testserver (npm run dev / telefoon, import.meta.env.DEV): het testproject gebruiken om sociale functies
 * met testaccounts te proberen zonder het echte project te raken. Aan met ?project=test in de adresbalk, uit met
 * ?project=echt (onthouden in kb-dev-project). In een build is import.meta.env.DEV false: daar kan dit nooit aan.
 */
export const DEV_SLEUTEL = 'kb-dev-project';
function devProject() {
  if (!(import.meta.env && import.meta.env.DEV) || typeof localStorage === 'undefined') return null;
  try {
    const q = new URLSearchParams(globalThis.location?.search || '').get('project');
    if (q === 'test' || q === 'echt') localStorage.setItem(DEV_SLEUTEL, q);
    return localStorage.getItem(DEV_SLEUTEL) === 'test' ? PROJECTEN.test : null;
  } catch (e) { return null }
}

/** Het project van de app: het echte project (sinds A4, 10 december). Tests (rls:test, db:test) blijven op PROJECTEN.test. */
export const SUPABASE = devProject() || PROJECTEN.echt;
/** Zoveel cijfers heeft een code in de mail: otp_length in supabase/config.jsonc (test/config.test.js vergelijkt ze). Zet je dat ooit anders, dan werkt een oude app
 *  gewoon door: die neemt elke code van 6 tot 10 cijfers aan, je moet er dan alleen zelf op de knop tikken. */
export const CODE_CIJFERS = 8;
/** Praat de app (op de testserver) met het testproject? */
export const opTestproject = SUPABASE === PROJECTEN.test;
