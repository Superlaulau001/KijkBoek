// Met welk Supabase-project praat de app? Eén plek, ook gebruikt voor de Content-Security-Policy (tools/pwa-plugin.js).
// De publishable key mag in de app (en in git): hij is openbaar en geeft alleen wat RLS toestaat.
// De secret key en het databasewachtwoord horen hier NOOIT: die staan alleen in .env.
// Nu: het testproject kijkboek-test (fase 1). Naar het echte project pas met akkoord van Laurens (plan-fase1, stap 12).
export const SUPABASE = Object.freeze({
  naam: 'kijkboek-test',
  url: 'https://ozdkidllkamoddzpiedu.supabase.co',
  key: 'sb_publishable_QTw_tq8Qv3JsTsRmouxm9Q_J0rrzjVj'
});
