// De herinneringen van de filmquiz. In de iOS-app zet de telefoon ze zelf klaar (core/wekker.js), voor de weken die de server al kent. Wie 'Herinner me elke
// week' aanzet, krijgt een dag en een kwartier van tevoren een melding dat je je kunt opgeven. Wie meedoet, krijgt hetzelfde voor de quiz, en een melding als
// de uitslag er is. Op de website kan dat niet: daar is er het agendabestand (agenda.js).
import { fmtKlok, t } from '../../core/i18n/index.js';
import { onthoudenAccount } from '../../core/auth/index.js';
import { getSetting, setSetting } from '../../core/settings.js';
import { inNederland, plusDagen, tijdstip } from '../../core/nederland.js';
import { weekNr } from '../../core/tijd.js';
import { VAN, wekker } from '../../core/wekker.js';
import { bron, quizAan } from './bron.js';
import { eindVan } from './klok.js';
import { quizNaam } from './genres.js';

const MIN = 60_000, DAG = 24 * 60 * MIN, KWARTIER = 15 * MIN;
/** Zo lang wat er klaarstaat nog goed genoeg is als je weer in de app komt. */
export const VERS = 6 * 60 * MIN;
/** De soort is het laatste cijfer van het nummer van een melding: zo vervangt opnieuw klaarzetten de vorige, en staat er nooit een dubbel. */
const SOORT = { morgenOpen: 1, bijnaOpen: 2, morgenQuiz: 3, bijnaQuiz: 4, uitslag: 5 };
/** Bij welke van de twee knoppen hoort de melding met dit nummer? */
const knopVan = id => (id % 10 <= SOORT.bijnaOpen ? 'opgeven' : 'meedoen');

/** Een dag eerder, op dezelfde kloktijd in Nederland. In het weekend dat de klok verzet wordt, is dat geen 24 uur. */
export const dagEerder = ms => { const { dag, tijd } = inNederland(ms); return tijdstip(plusDagen(dag, -1), tijd) };

const melding = (q, soort, op, k) => ({ id: VAN + weekNr(Date.parse(q.maandag) + DAG / 2) * 10 + SOORT[soort], op, titel: quizNaam(q.genre), tekst: t('quiz.melding.' + soort, { k: fmtKlok(k) }), naar: 'quiz' });

/** Wat er klaar moet staan, op de klok van de server. wil = {opgeven, meedoen}. → [{id, op, titel, tekst, naar}], of null als we de stand nog niet weten */
export function herinneringen(stand, nu, wil) {
  if (!wil.opgeven && !wil.meedoen) return [];
  if (stand.stand !== 'ok') return null;
  const uit = [], { mij, quiz: q } = stand, zet = (...m) => { if (m[2] > nu) uit.push(melding(...m)) };
  if (wil.opgeven && !mij.geschorst && !mij.beheerder) {
    for (const v of stand.volgende) {
      if (mij.weerVanaf && v.openOp < mij.weerVanaf) continue;   // je won net: die week kun je je niet opgeven
      zet(v, 'morgenOpen', dagEerder(v.openOp), v.openOp); zet(v, 'bijnaOpen', v.openOp - KWARTIER, v.openOp);
    }
  }
  if (wil.meedoen && q?.meedoen && !q.afgezegd) {
    zet(q, 'morgenQuiz', dagEerder(q.startOp), q.startOp); zet(q, 'bijnaQuiz', q.startOp - KWARTIER, q.startOp);
    if (nu < eindVan(q) || q.punten) zet(q, 'uitslag', q.uitslagOp, q.uitslagOp);   // was je er niet, dan is er voor jou niets te zien
  }
  return uit;
}

/** Los te maken voor de tests; de app gebruikt de vaste hieronder. */
export function maakHerinner({ w = wekker, b = bron, aan = quizAan, wie = () => onthoudenAccount()?.id, lees = getSetting, zet = setSetting, nu = Date.now } = {}) {
  let mag = w.kan() ? 'vraag' : 'kanNiet', klaar = '', laatst = -Infinity;
  const wil = () => ({ opgeven: !!lees('quizOpgeven'), meedoen: !!lees('quizMeedoen') });

  /** Klaarzetten wat er nu klaar moet staan. Mag bij elke verandering: gelijk blijft gelijk. Kennen we de weken nog niet (geen internet), dan gaat alleen weg wat je
   *  uitzette: anders kreeg je die melding toch nog. */
  function bij() {
    if (mag !== 'aan' || b().voorbeeld) return;
    const wat = wil(), lijst = herinneringen(b().stand(), b().nu(), wat), sleutel = JSON.stringify(lijst || wat);
    if (sleutel === klaar || !lijst && wat.opgeven && wat.meedoen) return;
    klaar = sleutel;
    const scheef = b().nu() - nu();   // loopt de klok van de telefoon voor of achter, dan komt de melding toch op tijd
    (lijst ? w.plan(lijst.map(x => ({ ...x, op: x.op - scheef }))) : w.haalWeg(id => !wat[knopVan(id)])).then(gelukt => { if (!gelukt && klaar === sleutel) klaar = '' });
  }
  /** In het voorbeeld klopt de tijd van de week niet: daar krijg je na een halve minuut één melding, om te zien hoe het werkt. */
  const proef = (q, soort, k) => { if (q) w.plan([melding(q, soort, nu() + 30_000, k)]) };

  /** Bij het openen van de app en steeds als je terugkomt. Veranderde er iets aan de weken, dan verandert wat er klaarstaat mee. */
  async function kijk() {
    if (!w.kan()) return;
    if (!wie()) return w.stil();   // wat er nog stond, was van iemand anders
    const was = mag; mag = await w.stand();   // je kunt ze intussen in iOS hebben uitgezet, of juist aan
    if (mag !== 'aan') return;
    if (!aan()) { klaar = ''; await w.plan([]); return }   // er is geen quiz (meer)
    if (b().voorbeeld || (was === 'aan' && nu() - laatst < VERS)) return;
    const fout = (wil().opgeven || wil().meedoen) && await b().ververs(); if (!fout) laatst = nu();   // mislukt: dan de volgende keer weer, en niet pas na VERS
    bij();
  }
  /** 'Herinner me elke week' aan of uit. Alleen na een tik: iOS vraagt je toestemming. → 'aan', 'uit' of 'magNiet' */
  async function zetOpgeven(wel) {
    if (wel) mag = await w.vraag();
    if (wel && mag !== 'aan') return 'magNiet';
    zet('quizOpgeven', wel); bij();
    if (wel && b().voorbeeld) { const v = b().stand().volgende[0]; proef(v, 'bijnaOpen', v?.openOp) }
    return wel ? 'aan' : 'uit';
  }
  /** Meldingen voor een quiz waar je aan meedoet, aan of uit (Instellingen). → 'aan', 'uit' of 'magNiet' */
  async function zetMeedoen(wel) {
    if (wel) mag = await w.vraag();
    if (wel && mag !== 'aan') return 'magNiet';
    zet('quizMeedoen', wel); bij(); return wel ? 'aan' : 'uit';
  }
  /** Je doet mee: dan horen er meldingen bij, tenzij je die uitzette. */
  async function doetMee() {
    if (!w.kan() || !wil().meedoen) return;
    mag = await w.vraag(); bij();
    if (mag === 'aan' && b().voorbeeld) { const q = b().stand().quiz; proef(q, 'bijnaQuiz', q?.startOp) }
  }
  return {
    bij, kijk, zetOpgeven, zetMeedoen, doetMee,
    /** Kan deze telefoon meldingen klaarzetten? */
    kan: () => w.kan(),
    /** Hoe de knoppen staan. magNiet: je zette meldingen van de app uit in iOS. */
    staat: () => ({ opgeven: wil().opgeven && mag === 'aan', meedoen: wil().meedoen && mag === 'aan', magNiet: mag === 'uit' }),
    /** Bij uitloggen. */
    vergeet() { klaar = ''; laatst = -Infinity; w.stil() }
  };
}
export const herinner = maakHerinner();
