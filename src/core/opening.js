// Het openingsscherm (#intro in index.html): de spoel staat er tot het eerste scherm klaar is, en gaat dan zacht over in de app.
// De beweging zelf staat in src/styles/opening.css.
//
// In de iOS-app staat dezelfde spoel er al vanaf je tik op het icoon: eerst op het opstartscherm van iOS, en daarna houdt
// OpeningViewController (ios/App/App/CapacitorView.swift) dat scherm vast. Pas als de pagina haar eigen spoel getekend heeft,
// meldt meldSpoel() dat, en laat iOS los. Zo is het scherm nooit leeg en springt er niets in beeld.
import { $ } from './dom.js';
import { punt } from './meting/index.js';
import { isNative } from './platform.js';

// staat: zoveel ms na het laden gaat de spoel weg. In die tijd komen de posters van het eerste scherm binnen, en ook het
// inlogscherm als je niet bent ingelogd. weg: zoveel ms later is #intro echt weg; iets langer dan --duur-opening (tokens.css).
// Op de website wacht je niet: daar gaat de spoel weg zodra het eerste scherm er staat, met een kortere overgang (wegKort).
export const OPENING = { staat: 1600, weg: 900, wegKort: 500 };

/** Bij de start aanroepen: zegt de iOS-app dat de spoel van de pagina er staat, twee beelden nadat hij getekend is. */
export function meldSpoel(g = globalThis) {
  const ios = g.webkit?.messageHandlers?.opening;   // bestaat alleen in de iOS-app
  if (!ios) return;
  const meld = () => g.requestAnimationFrame(() => g.requestAnimationFrame(() => ios.postMessage('spoel')));
  const img = $('#intro img');
  (img?.decode ? img.decode() : Promise.resolve()).then(meld, meld);
}

/** Het eerste scherm staat klaar: de spoel mag gaan. eerst (alleen de website): hier nog even op wachten, bijvoorbeeld op het inlogscherm. */
export async function sluitOpening(eerst) {
  const intro = $('#intro');
  if (!intro) return;
  const tijd = new Promise(r => setTimeout(r, Math.max(0, OPENING.staat - performance.now()))), kort = !isNative();
  if (kort) { intro.classList.add('kort'); await Promise.race([tijd, eerst]) } else await tijd;
  punt('intro weg');
  intro.classList.add('weg');
  setTimeout(() => intro.remove(), kort ? OPENING.wegKort : OPENING.weg);
}
