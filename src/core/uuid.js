// crypto.randomUUID bestaat alleen in een 'veilige context' (https of localhost). Op de iPhone via
// http://<Mac>.local:5173 (npm run telefoon) ontbreekt hij, en dan mislukt elke schrijfactie.
// In de echte app (GitHub Pages = https, Capacitor = capacitor://localhost) is hij er altijd;
// daar doet dit niets. crypto.getRandomValues bestaat wel overal.

/** Willekeurige uuid (versie 4) via crypto.getRandomValues. */
export function uuidV4(c = globalThis.crypto) {
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;   // versie 4
  b[8] = (b[8] & 0x3f) | 0x80;   // variant 10xx
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Vult crypto.randomUUID aan als hij ontbreekt, zodat alle code gewoon crypto.randomUUID() kan blijven gebruiken. */
export function vulRandomUUID(c = globalThis.crypto) {
  if (c && typeof c.randomUUID !== 'function') c.randomUUID = () => uuidV4(c);
}
