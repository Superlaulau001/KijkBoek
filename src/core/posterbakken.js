// Posterbakken (6-maandenregel), gedeeld door de service worker (web) en core/posters.js (iOS-app).
// Een cache onthoudt geen datum. Daarom komen posters in een 'bak' per 90 dagen: nieuwe posters in de
// huidige bak, lezen uit de huidige en de vorige, oudere bakken gaan weg. Zo is een poster nooit ouder dan 180 dagen.
// tools/pwa-plugin.js zet deze regels letterlijk in sw.js (zonder 'export'): houd dit bestand puur, zonder imports.
export const BAK = 90 * 864e5;
export const bakVan = t => 'kijkboek-posters-' + Math.floor(t / BAK);
export const houdBakken = t => [bakVan(t), bakVan(t - BAK)];
export const MAX_PER_BAK = 1500, NA_TRIM = 1200;   // meer dan 1500 posters in een bak: terug naar de nieuwste 1200
