// Wat er op het doek en op het gordijn te zien is. De film is een voorbeeld: een aftelstrook, een titel en één getekend beeld.
const B = 1280, H = 720, zacht = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x) };
export const doek = Object.assign(document.createElement('canvas'), { width: B, height: H }), tekst = Object.assign(document.createElement('canvas'), { width: 1120, height: 480 }), namen = document.createElement('canvas');
const x = doek.getContext('2d'), t2 = tekst.getContext('2d'); let prent;
export const laadFilm = async () => { prent = new Image(); prent.src = './film/perron.webp'; await prent.decode() };

/** Teken het beeld op moment t (seconden na het begin). Geeft terug hoeveel licht het doek in de zaal werpt. */
export function tekenFilm(t) {
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.textAlign = 'center';
  if (t < 7) {   // aftellen van 7 naar 1
    const n = 7 - Math.floor(t), f = t % 1; x.fillStyle = '#EFE6D2'; x.fillRect(0, 0, B, H); x.fillStyle = 'rgba(70,58,46,.26)'; x.beginPath(); x.moveTo(B / 2, H / 2); x.arc(B / 2, H / 2, 900, -Math.PI / 2, -Math.PI / 2 + f * 2 * Math.PI); x.fill();
    x.strokeStyle = '#3A2F28'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, H / 2); x.lineTo(B, H / 2); x.moveTo(B / 2, 0); x.lineTo(B / 2, H); x.stroke(); x.lineWidth = 7; for (const r of [250, 285]) { x.beginPath(); x.arc(B / 2, H / 2, r, 0, 7); x.stroke() }
    x.fillStyle = '#241C18'; x.font = '600 380px Jost, Futura, sans-serif'; x.textBaseline = 'middle'; x.fillText(n, B / 2, H / 2 + 26); return { kleur: [1, .9, .7], sterk: 1 - .08 * f };
  }
  x.fillStyle = '#0c0718'; x.fillRect(0, 0, B, H);
  if (t < 11.4) { const a = zacht((t - 7.5) / .8) * (1 - zacht((t - 10.6) / .7)); x.globalAlpha = a; x.fillStyle = '#FBE3A6'; x.textBaseline = 'alphabetic'; x.font = '600 128px Jost, Futura, sans-serif'; x.fillText('Perron 5a', B / 2, 380); return { kleur: [.42, .36, .62], sterk: .05 + .2 * a } }
  const u = t - 11.4, a = zacht(u / 1.4), s = 1.24 - .2 * zacht(u / 26), px = (1 - zacht(u / 26)) * -.16 * B; x.globalAlpha = a; x.drawImage(prent, (B - B * s) / 2 + px * .6, (H - H * s) * .62, B * s, H * s); return { kleur: [.5, .42, .95], sterk: a * (.5 + .04 * Math.sin(u * 1.7)) };
}
/** De titel met de tijd die nog rest, als licht op het gordijn. */
export function tekenTekst(sec) {
  const m = Math.floor(sec / 60), s = String(Math.floor(sec % 60)).padStart(2, '0'); t2.fillStyle = '#000'; t2.fillRect(0, 0, 1120, 480); t2.filter = 'blur(.8px)'; t2.fillStyle = '#fff'; t2.textAlign = 'center';
  t2.font = '600 158px Jost, Futura, sans-serif'; t2.fillText('Perron 5a', 560, 216); t2.font = '500 92px Jost, Futura, sans-serif'; t2.fillText(`nog ${m}:${s}`, 560, 352); t2.filter = 'none';
}
/** Alle namen onder elkaar, elk op een eigen strook: zo passen ze op de plaatjes op de stoelen. */
export function tekenNamen(lijst) {
  const h = 72; namen.width = 256; namen.height = h * lijst.length; const c = namen.getContext('2d'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = c.strokeStyle = '#000'; c.lineWidth = 2.6; c.lineJoin = 'round'; c.font = '600 58px Jost, Futura, sans-serif'; lijst.forEach((n, i) => { c.fillText(n.naam, 128, h * (i + .5) + 3); c.strokeText(n.naam, 128, h * (i + .5) + 3) }); return namen;
}
