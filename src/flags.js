// Alle vlaggen op één plek. Nieuwe functies staan uit tot ze af zijn.
// Later kunnen deze waarden vanuit Supabase worden overschreven (remote config); dit zijn de standaardwaarden.
export const flags = {
  clips: false,       // trailers via YouTube: uit, geen YouTube-speler in de app (code blijft bewaard)
  posterCacheNative: true, // iOS-app: posters zelf bewaren (core/posters.js), op het web doet de service worker dat; aan om te testen op de iPhone
  tikBovenaan: true,  // iOS-app: tik op de statusbalk = naar boven (core/bovenaan.js, via @capacitor/status-bar)
  mascotte: true,    // het maatje van de app (klapper of spoel, kiezen in Instellingen): aan om te testen, zie docs/mascotte.md
  mascottePlekken: true,   // test: maatje op Start en Cijfers (tik = beweging); plekken zijn voorlopig, zie docs/mascotte.md
  devBackup: true,    // backup-export/import en backup-herinnering: alleen tijdens het bouwen, uit bij de release
  accounts: false,    // verplicht inloggen bij de eerste start (fase 1)
  vrienden: false,    // echte vrienden i.p.v. de huidige demo (fase 2)
  vriendenDemo: !!import.meta.env?.DEV, // de demo-tab Vrienden (nepmensen, nepchats): alleen tijdens het bouwen, nooit in de testversie of de App Store
  chat: false,        // chat 1-op-1 (fase 2)
  groepen: false,     // groepen met chat (fase 2)
  push: false,        // pushmeldingen (fase 2)
  festivals: false,   // fase 3
  filmhuizen: false,  // fase 3
  quiz: false,        // genrequizzen (later)
  regioUS: false,     // regio-keuze US (later)
  gesponsord: false,  // gesponsorde plank op Ontdek: commercieel, eerst TMDB-licentie nodig
  donaties: false     // commercieel, eerst TMDB-licentie nodig
};
