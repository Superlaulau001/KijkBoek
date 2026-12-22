// Keuze-Maker: heel A, met een terugknop naar Ontdek. Rolt de naam onder de rand, dan wordt het een balk met de naam erin.
import { t, link, lijntje } from './blokken.mjs'; import { foto, VAK, ruil } from './foto.mjs'; import { MAKERS } from './data.mjs'; import { A } from './a.mjs';
const y = MAKERS.yara;
export const MAKER = {
  naam: 'Keuze-Maker', titel: 'Maker van de week', extra: A.extra,
  html: () => { let s = ruil(A.html(), new RegExp(`<section aria-label="${y.naam}"[\\s\\S]*?</section>`), `<section aria-label="${y.naam}" style="${VAK}">${foto({ terug: true })}</section>`);
    s = ruil(s, '<main ', `<header style="position:sticky;top:0;z-index:4;flex:none;height:0"><div style="opacity:{{ balk }};transition:opacity .2s;position:absolute;left:0;right:0;top:0;height:60px;box-sizing:border-box;display:flex;align-items:center;padding:0 20px 0 62px;background:${t.bg};border-bottom:1px solid ${t.lijn};pointer-events:none"><span aria-hidden="true" style="font-weight:600;font-size:20px;line-height:1.2">${y.naam}</span></div>${link('Keuze-Ontdek', `position:absolute;left:10px;top:8px;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:${t.vlak2};color:${t.tekst};`, lijntje('<path d="m15 5-7 7 7 7"></path>', 24, 2.4), 'Terug naar Ontdek')}</header>\n<main `);
    return ruil(s, '<a href="#" aria-label="Ontdek"', '<a href="Keuze-Ontdek.dc.html" aria-label="Ontdek"') },
  logica: () => { let s = ruil(A.logica(), "lijst: [], wie: ''", "lijst: [], wie: '', balk: false");
    s = ruil(s, 'renderVals() {', `componentDidMount() { this.rolt = () => { const balk = window.scrollY > document.querySelector('main section').offsetHeight - 150; if (balk !== this.state.balk) this.setState({ balk }); }; window.addEventListener('scroll', this.rolt, { passive: true }); this.rolt(); }
  componentWillUnmount() { window.removeEventListener('scroll', this.rolt); }
  renderVals() {`);
    return ruil(s, 'v = { gekozen,', 'v = { balk: this.state.balk ? 1 : 0, gekozen,') },
};
