// De tekst van de iOS-statusbalk (tijd, batterij) is altijd licht: achter elk scherm staat donkerblauw. Een scherm met een foto
// bovenaan (Profiel, een groep) legt daar zelf een donker verloop overheen. Alleen in de iOS-app (@capacitor/status-bar).
import { isNative } from './platform.js';

/** Bij de start aanroepen. */
export async function startStatusbalk() {
  if (!isNative()) return;
  const { StatusBar, Style } = await import('@capacitor/status-bar');
  await StatusBar.setStyle({ style: Style.Dark });   // Style.Dark = lichte tekst
}
