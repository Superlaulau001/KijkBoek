// Wat er als plaatje op het gordijn, op het doek en op de stoelen komt: de titel met de tijd, de aftelstrook en de namen. Getekend op een canvas.
import { cssVar } from '../../../core/dom.js';

const canvas = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
const letter = (gewicht, maat) => `${gewicht} ${maat}px ${cssVar('--font-tekst')}`, titel = maat => `500 ${maat}px ${cssVar('--font-kop')}`;   // een filmtitel staat overal in de titelletter
/** Eerst de letters laden: een canvas wacht daar niet zelf op. */
export const laadLetters = () => Promise.all([letter(500, 40), titel(40)].map(f => document.fonts.load(f).catch(() => {})));

/** Twee regels als licht op het gordijn: wit op zwart. Een lange titel wordt kleiner, zodat hij altijd past. → (boven, onder) => canvas */
export function maakTekst() {
  const c = canvas(1120, 480), x = c.getContext('2d');
  return (boven, onder) => {
    x.fillStyle = 'black'; x.fillRect(0, 0, c.width, c.height); Object.assign(x, { fillStyle: 'white', textAlign: 'center', filter: 'blur(.8px)' });
    for (const [tekst, zet, groot, y] of [[boven, titel, 167, 216], [onder, maat => letter(500, maat), 92, 352]]) {
      x.font = zet(groot); const past = Math.min(1, 1060 / x.measureText(tekst).width);
      if (past < 1) x.font = zet(Math.floor(groot * past));
      x.fillText(tekst, c.width / 2, y);
    }
    x.filter = 'none';
    return c;
  };
}

/** De aftelstrook van een ouderwetse film: van 7 naar 1, met een wijzer die rondgaat. → t (seconden) => { canvas, kleur en sterk = het licht dat hij de zaal in werpt } */
export function maakStrook() {
  const B = 1280, H = 720, c = canvas(B, H), x = c.getContext('2d'), [papier, inkt, lijn, waas] = ['papier', 'inkt', 'lijn', 'waas'].map(k => cssVar('--strook-' + k));
  const streep = (...punten) => { x.beginPath(); punten.forEach(([a, b], i) => (i % 2 ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke() };
  return t => {
    const deel = t % 1; x.fillStyle = papier; x.fillRect(0, 0, B, H);
    x.fillStyle = waas; x.beginPath(); x.moveTo(B / 2, H / 2); x.arc(B / 2, H / 2, 900, -Math.PI / 2, (deel * 2 - .5) * Math.PI); x.fill();
    x.strokeStyle = lijn; x.lineWidth = 3; streep([0, H / 2], [B, H / 2], [B / 2, 0], [B / 2, H]);
    x.lineWidth = 7; for (const r of [250, 285]) { x.beginPath(); x.arc(B / 2, H / 2, r, 0, 7); x.stroke() }
    x.fillStyle = inkt; x.font = letter(600, 380); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(7 - Math.floor(t), B / 2, H / 2 + 26);
    return { canvas: c, kleur: [1, .9, .7], sterk: 1 - .08 * deel };
  };
}

/** De namen onder elkaar, elk op een eigen strook: zo passen ze op de naamplaatjes. */
export function tekenNamen(lijst) {
  const h = 72, c = canvas(256, h * lijst.length), x = c.getContext('2d');
  Object.assign(x, { textAlign: 'center', textBaseline: 'middle', fillStyle: 'black', strokeStyle: 'black', lineWidth: 2.6, lineJoin: 'round', font: letter(600, 58) });
  lijst.forEach(({ naam }, i) => { x.fillText(naam, 128, h * (i + .5) + 3, 240); x.strokeText(naam, 128, h * (i + .5) + 3, 240) });
  return c;
}
