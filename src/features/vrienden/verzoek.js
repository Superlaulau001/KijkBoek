// Een vriendverzoek beantwoorden. Accepteer je iemand in een lijst, dan draait er op de plek van de knop een ring tot het echt gelukt is. Die wordt een vinkje,
// en de regel zegt dat jullie nu vrienden zijn. Zolang je dat ziet wacht het opnieuw tekenen van de lijst (naVerzoek): daarna staat het verzoek er niet meer.
import { eenKeer } from '../../core/actions.js';
import { haalEraf, legErop } from '../../core/dom.js';
import { toast, zeg } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { t } from '../../core/i18n/index.js';
import { an, anker, laag, mag, plek } from '../../ui/beweeg/basis.js';
import { DUUR } from '../../ui/beweeg/stappen.js';
import { draaiRing, ringHtml, sluitRing } from '../../ui/beweeg/ring.js';
import { onthoudWoord } from '../../ui/beweeg/woord.js';
import { bron } from './bron.js';

const rust = ms => new Promise(r => setTimeout(r, ms));
let bezig = 0; const wacht = new Set();
/** fn nu, of zodra er geen ring meer in beeld is. Dezelfde fn staat er dan maar één keer in. */
export function naVerzoek(fn) { if (bezig) wacht.add(fn); else fn() }
function los() { if (--bezig) return; const rij = [...wacht]; wacht.clear(); rij.forEach(f => f()) }

/** De ring op de plek van de knop. → {gelukt, mis}, of null als er niets te bewegen valt (of op een plek zonder zo'n rij, zoals een profiel). */
function ringOp(knop) {
  const rij = mag() && knop?.closest('.vverzoek'); if (!rij) return null;
  anker(rij); const vak = laag('vvring'), { x, y, b, h } = plek(knop, rij); vak.innerHTML = ringHtml({ maat: 34, dik: 2.6 });
  vak.style.cssText = `left:${x}px;top:${y}px;width:${b}px;height:${h}px`; legErop(rij, vak);
  const ring = vak.firstElementChild, weg = [...rij.querySelectorAll('[data-vr-nee], [data-vr-ja]')].map(k => an(k, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: k === knop ? 'scale(.74)' : 'scale(1)' }], 150, { vaart: 'ease-in', blijf: true }));
  draaiRing(ring); bezig++;
  return {
    async gelukt() {
      try {
        const af = sluitRing(ring), regel = rij.querySelector('.vvwie > span > span'); await rust(DUUR.sluit);
        if (rij.isConnected) { const erna = onthoudWoord(regel, { duur: DUUR.regel }); regel.textContent = t('vrienden.nuVriendenKort'); erna(regel) }
        await af; if (rij.isConnected) await rust(DUUR.leesRegel);
      } finally { los() }
    },
    mis() { weg.forEach(a => a.cancel()); haalEraf(vak); los() }
  };
}

/** Accepteren of weigeren. Ook van iemand die nog niet in de lijst staat: zijn profiel wist het eerder. knop = waar je op tikte. */
export const verzoek = (id, ja, knop) => eenKeer('persoon:' + id, async () => {
  const naam = bron().persoon(id)?.naam || id, ring = ja ? ringOp(knop) : null; let r;
  try { r = await (ja ? bron().accepteer(id) : bron().weiger(id)) } catch (e) { ring?.mis(); throw e }
  if (r.fout) { ring?.mis(); feedback('fout'); return toast(t('vrienden.echt.fout.' + r.fout)) }
  if (ja) feedback('gelukt');
  if (ring) { zeg(t('vrienden.nuVrienden', { naam })); await ring.gelukt() } else toast(t(ja ? 'vrienden.nuVrienden' : 'vrienden.verzoekWeg', { naam }));
});
