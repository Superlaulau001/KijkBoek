// Centrale app-instellingen. De naam is tijdelijk: verander hem alleen hier.
export const APP_NAME = 'KijkBoek';
// Naam van het maatje (de klapper of de spoel, welk figuurtje je ook kiest). Alleen hier; in teksten {maatje}
// schrijven (core/i18n vult het in, net als {app}). Waar de naam in de app komt, bepalen we in de ontwerpfase.
export const MAATJE_NAAM = 'Mizo';
// Link om de app te krijgen (App Store of eigen domein), bijv. voor 'Uitnodigen'. Leeg zolang er geen echte link is:
// dan delen we alleen tekst. Niet location.href: in de iOS-app is dat capacitor://localhost/, dat werkt bij niemand.
export const APP_LINK = '';
// Verhoog bij elke zichtbare wijziging (wordt getoond in Instellingen).
export const VERSION = '10.43';
// TMDB-taal: altijd en-US (titels Engels; beschrijvingen in de app-taal via 'translations').
// De regio staat niet hier maar volgt de instelling (core/settings.js, regio()).
export const TMDB = { language: 'en-US' };
