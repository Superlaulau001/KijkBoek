// Centrale app-instellingen. De naam van de app staat hier. Op twee plekken staat hij nog los, omdat die deze code niet lezen:
// public/privacy.html en supabase/config.jsonc (afzender en onderwerp van de inlogmails); test/config.test.js vergelijkt ze.
export const APP_NAME = 'Fillem';
// Naam van het maatje (de klapper of de spoel, welk figuurtje je ook kiest). Alleen hier; in teksten {maatje}
// schrijven (core/i18n vult het in, net als {app}).
export const MAATJE_NAAM = 'Mizo';
// Link om de app te krijgen (App Store of eigen domein), bijv. voor 'Uitnodigen'. Leeg zolang er geen echte link is:
// dan delen we alleen tekst. Niet location.href: in de iOS-app is dat capacitor://localhost/, dat werkt bij niemand.
export const APP_LINK = '';
// De app in de App Store, voor de welkomstpagina van de website. Leeg = geen link. Zodra dit is ingevuld zie je op een telefoon alleen nog een knop
// hierheen, en niet meer de website (core/telefoon.js).
export const APP_STORE = '';
// Hier mailen mensen ons (ook in public/privacy.html, voorwaarden.html en spelregels.html).
export const CONTACT = 'hallo@fillem.nl';
// Verhoog bij elke zichtbare wijziging (wordt getoond in Instellingen).
export const VERSION = '13.35';
// TMDB-taal: altijd en-US (titels Engels; beschrijvingen in de app-taal via 'translations').
// De regio staat niet hier maar volgt de instelling (core/settings.js, regio()).
export const TMDB = { language: 'en-US' };
