// Praten met een winnaar: wat je als Fillem terugschrijft, en welke berichten nog op antwoord wachten. Het gesprek zelf tekent prijs-screen.js.
import { $ } from '../../core/dom.js';
import { registerAttrs } from '../../core/actions.js';
import { keepTop, topS } from '../../core/sheets.js';
import { feedback } from '../../core/feedback/index.js';
import { zodraLos } from '../../core/vinger.js';
import { stuur } from '../../core/gedeeld/quizbeheer.js';
import { heleWeek, nietsTerug, opWeek, stand, vraagWeek } from './logic.js';
import { tk } from './woorden.js';
import { doe, isTop, teken } from './doen.js';

/** prijs → het laatste bericht dat je die winnaar stuurde, tot we het in het gesprek terugzien: {d, zin, kent, gezien, anders}. d = het venster waar het
 *  vandaan komt. kent = de berichten die er al waren. gezien = het laatste dat op je scherm stond toen je hem stuurde. anders = daarna begon je in het veld
 *  aan iets anders, in plaats van erachter door te typen. */
const post = new Map();
export const vergeetPost = () => post.clear();
const plekVan = (z, p) => p.berichten.findIndex(b => b.vanFillem && b.tekst === z.zin && !z.kent.has(b.id));

/** Het is er: uit het veld. Wat je er intussen achter typte, blijft staan. */
function uitVeld(id, z) {
  const { tekst } = stand(), typte = (tekst[id] || '').trimStart(); post.delete(id); if (z.d.foutBij === 'praat-' + id) z.d.fout = null;
  if (!z.anders && typte.startsWith(z.zin)) tekst[id] = typte.slice(z.zin.length).trimStart();
}
/** Er ging vanaf hier een bericht van Fillem heen (het laatste, of dat op plek i). Schreef de winnaar vlak ervoor iets wat nog niet op je scherm stond, dan is
 *  het daar geen antwoord op, en blijft dat wachten. gezien = het laatste bericht dat er wel stond. */
export function blijftWachten(p, gezien, i = p.berichten.findLastIndex(b => b.vanFillem)) {
  const zag = p.berichten.findIndex(b => b.id === gezien) + 1, las = p.berichten.slice(0, zag).findLast(b => !b.vanFillem);
  if (zag && p.berichten.slice(zag, i).some(b => !b.vanFillem)) [p.berichten[i], las].forEach(b => b && nietsTerug(b));
}
/** Ook als het antwoord van de server niet aankwam, zien we hier dat je bericht er is. Het scherm wacht met tekenen zolang je in een veld staat (herteken in
 *  doen.js), maar nu niet: anders stuur je het nog een keer. */
opWeek(heel => {
  const d = topS(); let er = false;
  for (const p of heel.prijzen) {
    const z = post.get(p.id), i = z ? plekVan(z, p) : -1; if (i >= 0) { er = true; uitVeld(p.id, z); blijftWachten(p, z.gezien, i) }
  }
  if (er && isTop('quizWeek') && d.id === heel.week.id && !d.bezig) Promise.resolve().then(() => zodraLos(() => teken(d)));
});

/** Een bericht aan een winnaar. Wat je typte blijft staan tot het aankomt, ook als je dit venster intussen dichtdoet. */
function praat(id) {
  const d = topS(), zin = isTop('quizWeek') && !d.bezig && stand().tekst[id]?.trim(); if (!zin) return;
  const van = heel => heel.prijzen.find(x => x.id === id), weer = post.get(id)?.zin === zin;
  const z = { d, zin, kent: new Set(van(heleWeek(d.id))?.berichten.map(b => b.id)), gezien: d.gezien?.[id] }; post.set(id, z);
  doe(d, 'praat-' + id, async () => {
    if (!weer) return stuur(id, zin); const er = await vraagWeek(d.id); if (er.fout) return er;   // misschien kwam het de vorige keer wel aan
    const p = van(er); return p && plekVan(z, p) >= 0 ? er : stuur(id, zin);
  }, () => { if (post.get(id) === z) uitVeld(id, z) }, { mis: tk('prijs.berichtNiet') });
}

registerAttrs({
  /** Op 'Dank je wel!' hoeft niets terug. id = het laatste bericht dat er stond toen je tikte. */
  qbNiets(b, e, id) {
    const x = isTop('quizWeek') && heleWeek(topS().id)?.prijzen.flatMap(p => p.berichten).find(y => y.id === id); if (!x) return;
    nietsTerug(x); feedback('gelukt'); teken(topS());
  },
  qbEerder(b, e, id) { const d = topS(); if (isTop('quizWeek')) { d.eerder = d.eerder === id ? null : id; keepTop() } },
  qbHelemaal(b, e, id) { const d = topS(); if (isTop('quizWeek')) { d.helemaal = id; teken(d) } },
  qbStuur: (b, e, id) => praat(id)
}, { account: 'profiel' });

const paneel = $('#panel');
paneel.addEventListener('input', e => {
  const d = topS(), el = e.target, id = el.dataset?.qbAntwoord, z = post.get(id); if (d?.k !== 'quizWeek' || !id) return;
  if (z && !el.value.trimStart().startsWith(z.zin)) z.anders = true;
  stand().tekst[id] = el.value; el.nextElementSibling?.setAttribute('aria-disabled', !!d.bezig || !el.value.trim());
});
// Enter verstuurt en Shift+Enter geeft een nieuwe regel, net als in Chat.
paneel.addEventListener('keydown', e => {
  const id = e.target.dataset?.qbAntwoord; if (id && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); praat(id) }
});
