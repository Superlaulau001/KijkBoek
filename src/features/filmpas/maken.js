// Je pas op je account zetten: een profiel met je naam, je gebruikersnaam en wie je films ziet. Dat gebeurt meteen na de code uit je mail. Je account bestaat dan al.
// Valt net dan het internet weg of sluit je de app, dan blijft wat je koos op dit toestel staan (core/gedeeld/bewaard.js) en gaat de app er later vanzelf mee verder.
import { onthoudenAccount } from '../../core/auth/index.js';
import { bewaar, bewaard } from '../../core/gedeeld/bewaard.js';
import { normaliseerNaam } from '../../core/gedeeld/naam.js';
import { bekendProfiel, laadProfiel, maakProfiel, zetProfiel } from '../../core/gedeeld/profiel.js';
import { zetWoorden } from '../profiel/mij-logic.js';
import { zetKleur } from './logic.js';

/** Daar moet je zelf iets aan doen: een andere naam kiezen. Al het andere kan later alsnog lukken. */
export const ANDERE_NAAM = ['naam-bezet', 'naam-niet-toegestaan', 'naam-vorm', 'weergavenaam'];

/** Wat er nog op je account moet: {naam, gebruikersnaam, kleur, openbaar, hier, gemaakt, fout}, of null. hier = je naam en je kleur staan al in de app;
 *  gemaakt = je profiel staat er, alleen 'Alleen vrienden' nog niet; fout = waarom het de vorige keer niet ging. */
export const pasWacht = () => bewaard('pas') ?? null;
export const bewaarPas = p => bewaar('pas', p);

async function zetOpAccount(p) {
  const van = onthoudenAccount()?.id, stap = erbij => { if (onthoudenAccount()?.id !== van) throw new Error('Intussen is er iemand anders ingelogd'); p = { ...p, ...erbij }; bewaarPas(p) };
  if (!p.hier) { await zetWoorden({ naam: p.naam }); await zetKleur(p.kleur); stap({ hier: true }) }
  if (!p.gemaakt) {
    const r = await maakProfiel(p.gebruikersnaam, p.naam);
    if (r.fout === 'al-profiel') {   // het lukte net ook al, alleen kwam het antwoord niet aan. Of je maakte er een op een ander toestel: dan blijft die zoals hij is
      const l = await laadProfiel(); if (l.fout) return { fout: l.fout };
      if (l.profiel?.gebruikersnaam !== normaliseerNaam(p.gebruikersnaam)) { stap({}); bewaarPas(null); return { ok: true } }
    } else if (r.fout) { stap({ fout: r.fout }); return { fout: r.fout } }
    stap({ gemaakt: true, fout: null });
  }
  // een nieuw profiel is altijd eerst openbaar. Koos je 'Alleen vrienden', dan is je pas pas klaar als dat ook gelukt is
  if (!p.openbaar && bekendProfiel()?.openbaar !== false) { const r = await zetProfiel({ openbaar: false }); if (r.fout) return { fout: r.fout } }
  stap({}); bewaarPas(null); return { ok: true };
}

let loopt = Promise.resolve();
/** Je pas op je account zetten, één keer tegelijk. nieuw = de pas die je net maakte; zonder: verder met wat er nog wachtte. Moest je een andere naam kiezen, dan
 *  wacht het daarop. → {ok} of {fout} */
export const maakAf = nieuw => (loopt = loopt.then(() => {
  const p = nieuw || pasWacht(); if (!p) return { ok: true };
  return ANDERE_NAAM.includes(p.fout) ? { fout: p.fout } : zetOpAccount(p);
}).catch(e => { console.error(e); return { fout: 'onbekend' } }));
