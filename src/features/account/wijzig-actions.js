// De knoppen van 'Nieuw wachtwoord' en 'Ander e-mailadres' (Instellingen → Account). Het venster wordt tijdens het typen en versturen niet opnieuw getekend: dan
// bleef het toetsenbord niet open, en was wat je typte weg. Alleen de knop, het rondje en de regel met een fout veranderen.
import { flags } from '../../flags.js';
import { registerActions } from '../../core/actions.js';
import { $ } from '../../core/dom.js';
import { feedback } from '../../core/feedback/index.js';
import { metMuis, opGroot } from '../../core/groot.js';
import { t } from '../../core/i18n/index.js';
import { registerSheet } from '../../core/router.js';
import { show, sluit, topS } from '../../core/sheets.js';
import { toast, zeg } from '../../core/toast.js';
import { naarVeld } from '../../core/toetsenbord.js';
import { leegCode, zetCode } from '../../ui/codevak.js';
import { zetDoe, zetKlaar } from '../../ui/doeknop.js';
import { volgendVeld, zetGoed, zetInvulFout } from '../../ui/invulveld.js';
import { tekenWoorden } from '../../ui/beweeg/woord.js';
import { stuurAdresOpnieuw, VENSTERS, verstuur } from './wijzig-logic.js';
import { drawAdres, drawAdresCode, drawWachtwoord, formulier, foutTekst, KNOP, waarden } from './wijzig-screen.js';

/** Het venster dat nu open staat, als het een van deze drie is. */
const open = () => (VENSTERS[topS()?.k] && formulier() ? topS() : null), w = (sleutel, extra) => t('account.wijzig.' + sleutel, extra);
const zegFout = (d, soort) => { d.fout = soort; zetInvulFout(formulier(), foutTekst(soort)) };
function zetBezig(d, aan) {
  const k = formulier().querySelector('.doe'); d.bezig = aan; k.disabled = aan; k.setAttribute('aria-busy', aan); return zetDoe(k, w(KNOP[d.k][aan ? 1 : 0]), aan ? 'bezig' : 'rust');
}
/** Een venster gaat open. Met een muis kun je meteen typen; op een telefoon komt het toetsenbord pas als je op een veld tikt. */
function openVenster(desc) { show({ over: true, ...desc }); if (metMuis()) formulier()?.querySelector('input:not([hidden])')?.focus({ preventScroll: true }) }

/** Wat er gebeurt als het gelukt is: het venster sluit, of je gaat door met de code. */
const KLAAR = {
  wachtwoordAnders: () => { sluit(); return w('wachtwoordKlaar') },
  adresAnders: (d, r) => { openVenster({ k: 'adresCode', adres: r.naar }); return '' },
  adresCode: (d, r) => { sluit(); return w('adresKlaar', { email: r.account.email }) }
};
async function versturen(d) {
  if (d.bezig) return; const v = waarden(), mis = VENSTERS[d.k].mis(v);
  if (mis) { zegFout(d, mis[1]); feedback('fout'); const el = $('#wz-' + mis[0]); return el && naarVeld(el) }
  zegFout(d, null); zetBezig(d, true); const r = await verstuur(d, v), hier = open() === d;
  if (!hier) {   // je sloot het venster intussen. Wat ervan kwam moet je wel weten
    d.bezig = false; if (r.fout) { feedback('fout'); return toast(foutTekst(r.fout)) }
    return d.k === 'wachtwoordAnders' ? toast(w('wachtwoordKlaar')) : r.account && toast(w('adresKlaar', { email: r.account.email }));
  }
  if (r.fout) {
    feedback('fout'); zetBezig(d, false); zegFout(d, r.fout); const veld = { oud: 'nu', zelfde: 'nieuw', bezet: 'email', code: 'code' }[r.fout], el = veld && $('#wz-' + veld);
    if (veld === 'code') { leegCode(el); naarVeld(el) } else if (el) { zetGoed(el, false); if (metMuis()) { el.focus(); el.select() } } return;
  }
  if (r.vraagt) { Object.assign(d, { bezig: false, fout: null, vraagt: r.vraagt }); return drawAdresCode(d) }
  const gezien = await zetKlaar(formulier().querySelector('.doe'), w(KNOP[d.k][2])); d.bezig = false; if (topS() !== d) return;
  const tekst = KLAAR[d.k](d, r); if (tekst) (gezien ? zeg : toast)(tekst);
}

if (flags.accounts) {
  registerSheet('wachtwoordAnders', drawWachtwoord); registerSheet('adresAnders', drawAdres); registerSheet('adresCode', drawAdresCode);
  registerActions({
    wachtwoordAnders: () => openVenster({ k: 'wachtwoordAnders' }), adresAnders: () => openVenster({ k: 'adresAnders' }),
    async adresOpnieuw() {
      const d = open(); if (d?.k !== 'adresCode' || d.bezig || d.stuurt) return;
      d.stuurt = true; const r = await stuurAdresOpnieuw(d); d.stuurt = false; if (open() !== d) return;
      if (r.fout) { feedback('fout'); return zegFout(d, r.fout) }
      zegFout(d, null); const el = () => $('#wz [data-act="adresOpnieuw"] span'); tekenWoorden(() => [el()], () => { el().textContent = w('opnieuwGestuurd') }); zeg(w('opnieuwGestuurd'));
    }
  }, { account: { wachtwoordAnders: 'profiel', adresAnders: 'profiel', adresOpnieuw: 'profiel' } });
  $('#panel').addEventListener('submit', e => { const d = open(); if (!d || e.target.id !== 'wz') return; e.preventDefault(); versturen(d) });
  $('#panel').addEventListener('keydown', e => {   // 'Volgende' op het toetsenbord: naar het volgende veld. In het laatste verstuurt het
    const n = e.key === 'Enter' && !e.isComposing && open() && e.target.closest('#wz') && e.target.value && volgendVeld(e.target); if (n) { e.preventDefault(); naarVeld(n) }
  });
  const rondjes = d => { for (const [veld, goed] of Object.entries(VENSTERS[d.k].goed)) { const el = $('#wz-' + veld); zetGoed(el, goed(el.value)) } };
  $('#panel').addEventListener('input', e => {
    const d = open(); if (!d || !e.target.closest?.('#wz')) return;
    if (d.fout) zegFout(d, null);   // die ging over wat er eerst stond
    if (e.target.id === 'wz-code') { if (zetCode(e.target).vol) versturen(d) } else rondjes(d);
  });
  opGroot(() => { const d = open(); if (d && d.k !== 'adresCode') rondjes(d) });   // het venster is opnieuw getekend, met wat je al typte
}
