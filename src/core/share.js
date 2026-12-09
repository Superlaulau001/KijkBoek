// Een bestand delen via het deelmenu van het toestel, of downloaden als dat niet kan.

/** Gooit een AbortError als de gebruiker het deelmenu sluit zonder te kiezen. */
export async function shareFile(blob, name, type, title) {
  let file = null; try { file = new File([blob], name, { type }) } catch (e) {}
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share(title ? { files: [file], title } : { files: [file] });
  else {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1500);
  }
}
