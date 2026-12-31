// Meldingen die de telefoon zelf op tijd laat zien, ook als de app dicht is of er geen internet is. Er komt geen server aan te pas. Alleen in de iOS-app:
// op de website zet je de quiz in je agenda (features/quiz/agenda.js).
// Werkt via het Capacitor-pakket @capacitor/local-notifications. Zit dat (nog) niet in de app, dan is de stand 'kanNiet' en gebeurt er niets.
// Let op bij dit pakket: 'at' moet een Date zijn, en een tijd in het verleden gaat meteen af. Het plugin-object is een Proxy: geef het nooit terug uit
// een async functie, want dan roept JavaScript er .then() op aan.
import { Capacitor, registerPlugin } from '@capacitor/core';

const NAAM = 'LocalNotifications';
/** Onze nummers. Buiten deze reeks blijven we overal van af. iOS bewaart hooguit 64 meldingen per app; wij zetten er hooguit MAX klaar. */
export const VAN = 7_000_000, TOT = 7_999_999, MAX = 40;
const vanOns = id => id >= VAN && id <= TOT;

/** Los te maken voor de tests; de app gebruikt de vaste hieronder. */
export function maakWekker({ cap = Capacitor, maak = () => registerPlugin(NAAM), nu = Date.now } = {}) {
  let plug = null, beurt = 0;
  const P = () => (plug ??= maak());
  const kan = () => !!(cap.isNativePlatform?.() && cap.isPluginAvailable?.(NAAM));
  /** → 'kanNiet' (website, of het pakket zit er niet in), 'vraag' (nog niet gevraagd), 'aan' of 'uit' (zelf uitgezet in iOS) */
  async function stand() {
    if (!kan()) return 'kanNiet';
    try { const { display } = await P().checkPermissions(); return display === 'granted' ? 'aan' : display === 'denied' ? 'uit' : 'vraag' } catch (e) { return 'kanNiet' }
  }
  /** Toestemming vragen. Alleen na een tik, nooit vanzelf: iOS vraagt het maar één keer. → de nieuwe stand */
  async function vraag() {
    if (await stand() !== 'vraag') return stand();
    try { await P().requestPermissions() } catch (e) { /* stand() zegt hoe het staat */ }
    return stand();
  }
  /** lijst = [{id, op (ms), titel, tekst, naar}]: alles wat er moet staan. Wat er van ons nog stond en er niet in zit, gaat weg. → gelukt? */
  async function plan(lijst) {
    const mijn = ++beurt;
    if (await stand() !== 'aan') return false;
    const goed = lijst.filter(w => vanOns(w.id) && w.op > nu() + 5000).sort((a, b) => a.op - b.op).slice(0, MAX);
    try {
      const { notifications: staat } = await P().getPending();
      if (mijn !== beurt) return false;   // intussen nog eens gepland: die laatste telt
      const weg = staat.filter(n => vanOns(n.id) && !goed.some(w => w.id === n.id)).map(n => ({ id: n.id }));
      if (weg.length) await P().cancel({ notifications: weg });
      if (mijn !== beurt) return false;
      if (goed.length) await P().schedule({ notifications: goed.map(w => ({ id: w.id, title: w.titel, body: w.tekst, sound: 'default', schedule: { at: new Date(w.op) }, extra: { naar: w.naar } })) });
      return true;
    } catch (e) { console.warn('Meldingen klaarzetten mislukt:', e); return false }
  }
  /** Alleen weg wat van ons is en waarvoor welke(id) klopt; de rest blijft staan. Voor als we (nog) niet weten wat er wel moet staan. → gelukt? */
  async function haalWeg(welke) {
    const mijn = ++beurt;
    if (await stand() !== 'aan') return false;
    try {
      const weg = (await P().getPending()).notifications.filter(n => vanOns(n.id) && welke(n.id)).map(n => ({ id: n.id }));
      if (mijn !== beurt) return false;
      if (weg.length) await P().cancel({ notifications: weg });
      return true;
    } catch (e) { console.warn('Meldingen weghalen mislukt:', e); return false }
  }
  /** Alles weg, zonder eerst iets op te vragen: bij uitloggen herlaadt de pagina meteen. */
  function stil() { beurt++; if (kan()) Promise.resolve(P().cancelAll()).catch(() => {}) }
  /** fn(naar) als iemand op een melding tikt. Was de app dicht, dan bewaart het pakket die tik tot wij luisteren. */
  function opTik(fn) {
    if (!kan()) return;
    Promise.resolve(P().addListener('localNotificationActionPerformed', ({ actionId, notification }) => { if (actionId === 'tap') fn(notification?.extra?.naar) })).catch(() => {});
  }
  return { kan, stand, vraag, plan, haalWeg, stil, opTik };
}

export const wekker = maakWekker();
