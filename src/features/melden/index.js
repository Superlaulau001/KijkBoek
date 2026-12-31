// Feature melden (fase 2, blok S6b, flags.melden): een review, bericht, profiel of TMDB-review melden (sheet 'melden'),
// en een TMDB-review verbergen (alleen voor jou). De knoppen staan in andere schermen (meldKnop, verbergKnop uit
// screen.js); hier: teksten, de sheet en wat de knoppen doen. Rekenen en versturen: logic.js.
import { registerSheet } from '../../core/router.js';
import { registerActions, registerAttrs, vraagZeker } from '../../core/actions.js';
import { show, back, topS, keepTop } from '../../core/sheets.js';
import { addTexts, t } from '../../core/i18n/index.js';
import { feedback } from '../../core/feedback/index.js';
import { toast } from '../../core/toast.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { meldenAan, verstuurMelding, verbergTmdb, vergeetMelden } from './logic.js';
import { bijUitloggen } from '../../core/sessie.js';
import { drawMelden, toelichtingTekst, foutTekst } from './screen.js';
import './style.css';

addTexts('nl', nl, 'melden'); addTexts('en', en, 'melden');
bijUitloggen(vergeetMelden);
registerSheet('melden', drawMelden);

const meldSheet = () => { const d = topS(); return d && d.k === 'melden' ? d : null };

registerAttrs({
  meld(b, e, soort) {
    if (!meldenAan()) return;
    const film = b.dataset.meldFilm;
    show({ k: 'melden', soort, doel: b.dataset.meldDoel, wie: b.dataset.meldWie || null, naam: b.dataset.meldNaam || null, filmId: film ? Number(film) : null });
  },
  meldReden(b, e, reden) {
    const d = meldSheet(); if (!d || d.bezig) return;
    Object.assign(d, { toel: toelichtingTekst(), reden, fout: null }); keepTop();
  },
  verbergTmdb(b, e, id) {
    verbergTmdb(id); feedback('lijst-gewijzigd'); toast(t('melden.verborgen'));
    keepTop();   // de reviews-sheet tekent zich opnieuw, zonder deze review
  }
}, { account: 'melden' });

registerActions({
  async meldVerstuur() {
    const d = meldSheet(); if (!d || d.bezig) return;
    Object.assign(d, { toel: toelichtingTekst(), fout: null, bezig: true }); keepTop();
    const r = await verstuurMelding({ soort: d.soort, doel: d.doel, filmId: d.filmId, reden: d.reden, toelichting: d.toel });
    d.bezig = false;
    if (topS() !== d) { if (r.fout) { feedback('fout'); toast(foutTekst(r.fout, d.soort)) } return }   // weggeveegd: dat het niet lukte moet je wel weten
    if (r.fout) { d.fout = r.fout; feedback('fout'); keepTop(); return }
    Object.assign(d, { klaar: true, nieuw: r.nieuw }); feedback('gemeld'); keepTop();
  },
  meldKlaar: () => back(),
  meldBlokkeer() {
    const d = meldSheet(); if (!d || !d.wie) return;
    const menu = { k: 'persoonMenu', naam: d.wie }; vraagZeker(menu, 'bevestig', 'blokkeren');   // het menu van deze persoon, met de vraag 'blokkeren?' al gesteld
    show(menu, { replace: true });
  }
}, { account: 'melden' });
