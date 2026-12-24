// Het licht dat de film de zaal in werpt: de gemiddelde kleur van het beeld, een paar keer per seconde afgekeken van de <video>.
import { meng } from './reken.js';

const B = 16, H = 9, PAUZE = .1;
const lin = v => { v /= 255; return v * (v * (v * .305306 + .682171) + .012523) };   // van schermkleur naar gemeten licht

/** → dt (seconden sinds de vorige keer) => { kleur: [r, g, b], sterk: 0 tot 1 }. Het volgt de film zacht, anders flikkert de zaal. */
export function maakFilmlicht(video) {
  const x = Object.assign(document.createElement('canvas'), { width: B, height: H }).getContext('2d', { willReadFrequently: true });
  let doel = { kleur: [1, 1, 1], sterk: 0 }, kleur = [1, 1, 1], sterk = 0, sinds = PAUZE, kan = true, bezig = false;
  async function kijk() {
    let som = [0, 0, 0];
    const klein = await createImageBitmap(video, { resizeWidth: B, resizeHeight: H });   // verkleinen doet de browser op de achtergrond. De film zelf tekenen kost elke keer 10 tot 20 ms
    x.drawImage(klein, 0, 0, B, H); klein.close();
    const d = x.getImageData(0, 0, B, H).data;
    for (let i = 0; i < d.length; i += 4) som = som.map((v, k) => v + lin(d[i + k]));
    const [r, g, b] = som.map(v => v / (B * H)), meest = Math.max(r, g, b, 1e-4), licht = .2126 * r + .7152 * g + .0722 * b;
    doel = { kleur: [r, g, b].map(v => .35 + .65 * v / meest), sterk: Math.min(1, .03 + 2.2 * licht ** .75) };
  }
  return dt => {
    sinds += dt;
    if (kan && !bezig && sinds >= PAUZE && video.readyState >= 2) {
      sinds = 0; bezig = true;
      kijk().catch(e => {
        if (e.name === 'InvalidStateError') return;   // er is net even geen beeld
        kan = false; doel = { kleur: [.8, .85, 1], sterk: .3 };   // de filmserver staat niet toe dat we het beeld bekijken: dan krijgt de zaal steeds hetzelfde zachte licht
      }).finally(() => { bezig = false });
    }
    const k = 1 - Math.exp(-dt * 9); sterk = meng(sterk, doel.sterk, k); kleur = kleur.map((v, i) => meng(v, doel.kleur[i], k));
    return { kleur, sterk };
  };
}
