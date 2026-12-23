// r6: de pagina achter de foto. Hetzelfde als de gekozen pagina van de maker, maar zonder filmhuis, en met de crewfoto in plaats van de klas.
import { kop, KN } from './blokken.mjs'; import { ruil } from './foto.mjs'; import { MAKER } from './maker.mjs'; import { crewfoto, wieIsDit, ook, extra, script } from './meer.mjs';
const tussen = (s, a, b, nieuw) => { const i = s.indexOf(a), j = s.indexOf(b); if (i < 0 || j < i) throw new Error('niet gevonden: ' + a.slice(-60)); return s.slice(0, i) + nieuw + s.slice(j) };
export const R6 = { naam: 'Makers-Yara', titel: 'Maker van de week', extra: MAKER.extra + extra,
  html: () => { let s = MAKER.html();
    s = tussen(s, kop('Zie hem in een filmhuis', { m: '36px 0 11px' }), kop('Drie vragen aan Yara', { m: '26px 0 8px' }), `<div style="margin-top:34px">${crewfoto('frituur', { css: 'margin:0 -20px;' })}${wieIsDit('frituur', 'margin-top:14px;')}</div>\n`);
    s = tussen(s, kop('De klas van 2026', { m: '30px 0 3px' }), kop('Volgende maandag jij?', { m: '26px 0 5px' }), ook('yara', 'margin-top:22px;') + '\n');
    s = ruil(s, 'Kijk op Yara’s site', 'Naar Yara’s site');
    s = s.replaceAll('{{ film.', '{{ f_frituur.').replaceAll('Keuze-Ontdek.dc.html"', 'Makers-1.dc.html" onClick="{{ terug }}"');
    return s },
  logica: () => ruil(ruil(ruil(script(), 'wie: {} };', 'wie: {}, balk: false };'), 'renderVals() {', `componentDidMount() { this.rolt = () => { const balk = window.scrollY > document.querySelector('main section').offsetHeight - 150; if (balk !== this.state.balk) this.setState({ balk }); }; window.addEventListener('scroll', this.rolt, { passive: true }); this.rolt(); }
  componentWillUnmount() { window.removeEventListener('scroll', this.rolt); }
  renderVals() {`), 'const s = this.state, v = {};', 'const s = this.state, v = { balk: s.balk ? 1 : 0, terug: e => { if (history.length > 1) { e.preventDefault(); history.back(); } } };') };
