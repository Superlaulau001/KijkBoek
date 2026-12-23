// feedback('gebeurtenis'): trilling, geluid en animatie op één plek, ingesteld in config.js.
// Houdt rekening met de schakelaars in Instellingen en met 'Beweging verminderen'.
import { FEEDBACK } from './config.js';
import { getSetting } from '../settings.js';
import { isNative } from '../platform.js';

const anims = new Map();
const geluiden = new Map();
let haptics = null, selectieKlaar = false;

/** Een feature registreert een animatie onder een naam: onAnim('pop', el => ...). */
export const onAnim = (naam, fn) => { anims.set(naam, fn); };

const minderBeweging = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Safari op het web kan niet trillen: daar mislukte het elke keer, met een fout in de console. */
const kanTrillen = () => isNative() || 'vibrate' in navigator;
async function tril(soort) {
  if (!kanTrillen()) return;
  try {
    if (!haptics) haptics = await import('@capacitor/haptics');
    const { Haptics, ImpactStyle, NotificationType } = haptics;
    // selectionChanged doet (web én iOS) niets zonder eerst selectionStart: één keer starten, daarna blijft hij klaar
    if (soort === 'selectie') { if (!selectieKlaar) { await Haptics.selectionStart(); selectieKlaar = true; } return await Haptics.selectionChanged(); }
    if (soort === 'gelukt') return await Haptics.notification({ type: NotificationType.Success });
    if (soort === 'waarschuwing') return await Haptics.notification({ type: NotificationType.Warning });
    if (soort === 'fout') return await Haptics.notification({ type: NotificationType.Error });
    const stijl = { licht: ImpactStyle.Light, middel: ImpactStyle.Medium, zwaar: ImpactStyle.Heavy }[soort] || ImpactStyle.Light;
    return await Haptics.impact({ style: stijl });
  } catch (e) { /* trillen kan niet op dit toestel */ }
}

function speel(bestand) {
  try {
    let a = geluiden.get(bestand);
    if (!a) { a = new Audio('/sounds/' + bestand); geluiden.set(bestand, a); }
    a.currentTime = 0; a.play().catch(() => {});
  } catch (e) {}
}

/** Meld een gebeurtenis, bijv. feedback('film-beoordeeld', knopElement). */
export function feedback(naam, el) {
  const c = FEEDBACK[naam];
  if (!c) { if (import.meta.env?.DEV) console.warn('Onbekende feedback:', naam); return; }
  if (c.haptic && getSetting('trillen')) tril(c.haptic);
  if (c.sound && getSetting('geluid')) speel(c.sound);
  if (c.anim && !minderBeweging()) { const f = anims.get(c.anim); if (f) f(el); }
}
