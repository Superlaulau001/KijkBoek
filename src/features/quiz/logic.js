// Wat elk scherm van de filmquiz moet laten zien, uit de stand van de server en de klok. Alleen rekenwerk: ophalen doet bron.js, tekenen doen de schermen.
import { store } from '../../core/store/index.js';
import { bekendProfiel } from '../../core/gedeeld/profiel.js';
import { ZAAL_OPEN, eindVan, faseVan } from './klok.js';
import { dagNr } from './tijden.js';

/** Hoeveel films je zag, geteld zoals de server dat doet: wat je zelf toevoegde telt niet mee, want dat kan iedereen verzinnen. */
export const gezienHier = () => store.films.all().filter(d => d.logs.length && !d.custom).length;
const eigenGezien = () => store.films.all().some(d => d.logs.length && d.custom);

const NIEUW = { bezet: 0, spelers: null, afgezegd: null, meedoen: false, uitgesloten: null, gesprek: null, films: null, punten: null, uitslag: null };
/** De week waar het nu om gaat. Ging er intussen een volgende groep open, dan is dat die: zo staat de knop er bij iedereen op dezelfde tel. */
export function weekVan(stand, nu) {
  const nieuw = stand.aan && stand.volgende.filter(v => v.openOp <= nu).pop();
  return nieuw ? { ...NIEUW, ...nieuw } : stand.quiz;
}

/** Verandert dit, dan ziet een scherm er anders uit: tijd om opnieuw te tekenen (leven.js). Ook om middernacht, want dan wordt 'morgen' vandaag. */
export function plekInWeek(s, nu) {
  if (s.stand !== 'ok') return s.stand;
  const q = weekVan(s, nu), binnen = !!q && nu >= q.startOp - ZAAL_OPEN && nu < eindVan(q);
  return `${q?.id} ${q && faseVan(q, nu)} ${binnen} ${dagNr(nu)}`;
}

/** Kan iemand ooit meedoen? Niet als je account geschorst is, en niet als je de vragen zelf maakt. mij = stand().mij */
export const isSpeler = mij => !mij.geschorst && !mij.beheerder;
/** Waarom je je voor deze week niet kunt opgeven, of null als het kan. De volgorde is die van de server (quiz_meedoen, migratie 41). */
export function waaromNiet(stand, q, gezien) {
  const m = stand.mij;
  if (q.uitgesloten) return 'uitgesloten';
  if (m.geschorst) return 'geschorst';
  if (m.beheerder) return 'beheerder';
  if (!m.profiel && !bekendProfiel()) return 'geen-profiel';   // net gemaakt: dat weet de app eerder dan de stand van de server
  if (m.weerVanaf && q.openOp < m.weerVanaf) return 'gewonnen';
  if (gezien < stand.filmsNodig) return 'te-weinig-films';
  return q.bezet >= stand.max ? 'vol' : null;
}

/** De server moet je punten nog tellen. s.nu = van wanneer de stand is: is die van vóór het einde, dan weten we alleen dat we het nog niet weten. Pas een stand van
 *  erna zonder punten betekent dat je er niet was. */
export const puntenKomen = (s, q) => !q.punten && s.nu < eindVan(q);
/** De quiz waar je aan meedeed is voorbij, maar de server zei nog niet hoe het ging: 'punten' of 'uitslag'. */
function watKomt(s, q, nu) {
  if (puntenKomen(s, q)) return 'punten';
  return nu >= q.uitslagOp && !q.uitslag ? 'uitslag' : null;
}

/**
 * s = wat bron().stand() geeft, nu = de klok van de bron, gezien = hoeveel films je hier zag (de server kan net achterlopen).
 * → {stand: 'laden' | 'fout' | 'uit'} zolang er niets te tonen is ('uit': er komt geen quiz aan), en anders {stand: 'ok', …}:
 *   q        de week waar het om gaat (ook als die voorbij is), of null
 *   fase     van die week (klok.js), of 'straks' als er nog geen is
 *   volgende de eerstvolgende week waarvoor je je nog niet kunt opgeven, of null
 *   doel     de week waar 'Doe mee' over gaat: q zolang die open is, anders volgende
 *   mee      je doet mee aan q
 *   erbij    je doet mee, of je bent eruit gehaald (dan moet je kunnen lezen waarom)
 *   kan      waarom 'Doe mee' voor `doel` niet kan (waaromNiet), of null
 *   speler   je kunt ooit meedoen (isSpeler)
 *   opnieuw  de eerstvolgende week waarvoor jij je weer kunt opgeven, of null. Won je net, dan sla je er een over
 *   gezien, missen   films gezien, en hoeveel er nog bij moeten. eigen: je hebt er te weinig, en je zag er ook die niet meetellen
 *   vrij     vrije stoelen in q
 *   zaal     je kunt nu naar binnen: vanaf een kwartier voor de start tot het einde
 *   komt     wat de server nog moet zeggen nu de quiz voorbij is (watKomt), of null
 *   erNiet   de quiz is voorbij, en je stuurde geen enkel antwoord in
 */
export function beeldVan(s, nu, gezien = gezienHier()) {
  if (s.stand !== 'ok') return { stand: s.stand, fout: s.fout };
  const q = weekVan(s, nu), volgende = (s.aan && s.volgende.find(v => v.openOp > nu)) || null, mee = !!q?.meedoen, erbij = mee || !!q?.uitgesloten;
  const fase = q ? faseVan(q, nu) : 'straks', doel = fase === 'open' && s.aan ? q : volgende, alles = Math.max(gezien, s.mij.gezien ?? 0);
  if (!doel && !erbij && !(q && s.prijs?.stand === 'invullen')) return { stand: 'uit' };   // moet je nog iets invullen, dan blijft de weg daarheen open
  const { weerVanaf } = s.mij, magWeer = v => v.openOp > nu && !(weerVanaf && v.openOp < weerVanaf);
  const na = mee && !q.afgezegd && nu >= eindVan(q), komt = na ? watKomt(s, q, nu) : null;
  return {
    stand: 'ok', fout: s.fout ?? null, q, fase, volgende, doel, mee, erbij, gezien: alles, missen: Math.max(0, s.filmsNodig - alles), eigen: alles < s.filmsNodig && eigenGezien(), nodig: s.filmsNodig, max: s.max, minimum: s.minimum,
    kan: doel ? waaromNiet(s, { ...NIEUW, ...doel }, alles) : null, vrij: q ? Math.max(0, s.max - q.bezet) : null, weerVanaf, speler: isSpeler(s.mij),
    opnieuw: (s.aan && s.volgende.find(magWeer)) || null, zaal: mee && !q.afgezegd && nu >= q.startOp - ZAAL_OPEN && nu < eindVan(q), komt,
    erNiet: na && !q.punten && komt !== 'punten', prijs: s.prijs
  };
}
