// Keuze-Ontdek: de foto uit A, met direct daaronder heel B. Eén pagina: eerst de maker, dan loop je de straat in.
import { link } from './blokken.mjs'; import { foto, VAK, ruil } from './foto.mjs'; import { MAKERS } from './data.mjs'; import { B } from './b.mjs';
const y = MAKERS.yara, STRAAT = '<section aria-label="De filmstraat"';
export const ONTDEK = {
  naam: 'Keuze-Ontdek', titel: 'Ontdek', extra: B.extra + `.foto img{transition:transform .35s}.foto:active img{transform:scale(1.025)}.foto:focus-within{outline:3px solid #86A8FF;outline-offset:-3px}\n`,
  html: () => { let s = ruil(B.html(), STRAAT, `<section class="foto" aria-label="Maker van de week" style="${VAK}">${link('Keuze-Maker', 'display:block;position:relative;height:100%;', foto(), `Maker van de week: ${y.naam}, nog 5 dagen`)}</section>\n${STRAAT}`);
    s = ruil(s, /<h1 ([^>]*)>Loop eens langs<\/h1>/, s.match(/<h1 [^>]*>Loop eens langs<\/h1>/)[0].replaceAll('h1', 'h2'));
    return ruil(s, '<main ', '<main aria-label="Ontdek" ') },
  /* Een tik in de agenda gaat naar de straat, niet naar de foto erboven. */
  logica: () => ruil(B.logica(), 'if (boven) window.scrollTo({ top: 0, behavior: zacht });', 'if (boven && s) window.scrollTo({ top: s.getBoundingClientRect().top + window.scrollY, behavior: zacht });'),
};
