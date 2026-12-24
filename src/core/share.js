// Een bestand of tekst delen via het deelmenu van het toestel (bestand: anders downloaden; tekst: anders kopiëren).

/** Tekst delen. → 'gedeeld' | 'gekopieerd' | 'gestopt' (deelmenu gesloten) | 'mislukt' (geen deelmenu en geen klembord) */
export async function shareText(text, title) {
  if (navigator.share) {
    try { await navigator.share(title ? { title, text } : { text }); return 'gedeeld' }
    catch (e) { if (e && e.name === 'AbortError') return 'gestopt' }
  }
  try { await navigator.clipboard.writeText(text); return 'gekopieerd' } catch (e) { return 'mislukt' }
}

/** Het deelmenu mag alleen open vlak na een tik. Duurde het klaarmaken te lang (traag internet), dan is een nieuwe tik nodig. */
export const teLaat = e => e?.name === 'NotAllowedError';

/** Een bestand in de map met downloads zetten (alleen op de website). */
export function bewaarBestand(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1500);
}

/** Gooit een AbortError als de gebruiker het deelmenu sluit zonder te kiezen. */
export async function shareFile(blob, name, type, title) {
  let file = null; try { file = new File([blob], name, { type }) } catch (e) {}
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share(title ? { files: [file], title } : { files: [file] });
  else bewaarBestand(blob, name);
}
