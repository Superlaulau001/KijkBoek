// Een maker invullen of wijzigen: alles op één scherm, en wat meestal leeg blijft staat onder 'Meer'. Alleen tekenen.
import { $ } from '../../core/dom.js';
import { esc, fmtDate } from '../../core/format.js';
import { button } from '../../ui/button.js';
import { sectieKop } from '../../ui/balk.js';
import { svg } from '../../ui/icon.js';
import { openScherm } from '../../ui/scherm.js';
import { LENGTE } from '../../core/gedeeld/makers.js';
import { beeldVan, kanLater } from './logic.js';
import { tk, foutTekst, naam } from './screen.js';

const waarde = (m, veld) => veld.split('.').reduce((x, k) => x?.[k], m) ?? '', kort = veld => veld.split('.').pop(), id = veld => 'mkr-' + veld.replace(/\./g, '-');
/** Een veld met zijn naam erboven. naam="…" is de plek in het werkstuk (logic.zetVeld). */
const veld = (m, k, { label = tk('veld.' + kort(k)), cijfers, regels, extra = '' } = {}) => {
  const attrs = `class="field" id="${id(k)}" name="${k}" maxlength="${cijfers ? 3 : LENGTE[kort(k)]}" enterkeyhint="next" ${extra}`;
  return `<div class="mkrveld"><label class="lab" for="${id(k)}">${label}</label>${regels ? `<textarea ${attrs} rows="${regels}">${esc(waarde(m, k))}</textarea>` : `<input ${attrs} ${cijfers ? 'inputmode="numeric"' : ''} autocomplete="off" value="${esc(waarde(m, k))}">`}</div>`;
};
/** Het vak om een foto te kiezen. De iPhone vraagt zelf: uit je foto's of met de camera. Zonder toestemming kan het nog niet: dan zegt de knop wat er eerst moet. */
function kiesVak(m, soort, klasse, bezig) {
  const url = beeldVan(m, soort), wat = tk(url ? soort + 'Ander' : soort + 'Kies'), binnenin = bezig === soort ? `<span role="status">${tk('openen')}</span>` : url ? `<img src="${url}" alt="">` : `${svg('plus')}<span aria-hidden="true">${tk(soort + 'Kort')}</span>`;
  return m.toestemming_op ? `<label class="mkrvak ${klasse}"><input class="vo" type="file" accept="image/*" data-mkr-foto="${soort}" aria-label="${wat}">${binnenin}</label>` : `<button class="mkrvak ${klasse}" data-act="mkrEerst" aria-label="${wat}">${binnenin}</button>`;
}
const vink = m => `<label class="mkrvink"><input type="checkbox" id="mkr-toestemming"${m.toestemming_op ? ' checked' : ''}><span class="mkrbol">${svg('check', 3)}</span>
  <span><b>${tk('toestemming')}</b><span class="zacht">${tk('waarvoor')} ${m.toestemming_op ? tk('gekregen', { dag: fmtDate(m.toestemming_op) }) : tk('daarna')}</span></span></label>`;

const vraag = (m, i) => `<h3 class="mkrkop">${tk('vraag', { n: i + 1 })}</h3>${['vraag_nl', 'antwoord_nl', 'vraag_en', 'antwoord_en'].map(k => veld(m, `vragen.${i}.${k}`, { regels: k.startsWith('antwoord') && 2 })).join('')}`;
const meer = m => `${veld(m, 'leeftijd', { cijfers: true, extra: 'aria-describedby="mkr-leeftijduitleg"' })}<p class="small" id="mkr-leeftijduitleg">${tk('leeftijdUitleg')}</p>
  ${veld(m, 'woonplaats')}${veld(m, 'link', { extra: 'type="url" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false"' })}
  ${veld(m, 'over_nl', { regels: 2 })}${veld(m, 'film.zin_nl', { regels: 2 })}
  ${sectieKop(tk('engels'))}<p class="small">${tk('engelsUitleg')}</p>${veld(m, 'citaat_en', { regels: 3 })}${veld(m, 'over_en', { regels: 2 })}${veld(m, 'film.zin_en', { regels: 2 })}
  ${sectieKop(tk('vragen'))}<p class="small">${tk('vragenUitleg')}</p>${m.vragen.map((_, i) => vraag(m, i)).join('')}`;

/** 'Nog nodig: de foto en de titel.' */
const nodig = lijst => { const w = lijst.map(k => tk('mist.' + k)), laatste = w.pop(); return tk('nogNodig', { wat: w.length ? tk('en', { eerst: w.join(', '), laatste }) : laatste }) };
/** Wat er misging. fout: een lijst met wat er mist, of één soort. */
const melding = d => (!d.fout ? '' : Array.isArray(d.fout) ? nodig(d.fout) : foutTekst(d.fout));

/** Sheet 'makerForm'. desc: {m (het werkstuk), meer (uitgeklapt), fout, bezig, openen (welke foto nu opengaat), zeker, gooi} */
export function drawMakerForm(d) {
  const { m } = d, onder = d.fout === 'toestemming' ? '' : melding(d), uit = d.bezig ? { disabled: 'disabled' } : undefined;
  openScherm({ titel: esc(naam(m)) || tk('nieuweMaker') }, `${vink(m)}${d.fout === 'toestemming' ? `<p class="poort-fout" role="alert">${melding(d)}</p>` : ''}
  <div class="mkrnaast">${kiesVak(m, 'foto', 'staand', d.openen)}<div>${veld(m, 'voornaam', { extra: 'autocapitalize="words"' })}${veld(m, 'achternaam', { extra: 'autocapitalize="words"' })}</div></div>
  ${veld(m, 'citaat_nl', { regels: 3, extra: `placeholder="${esc(tk('citaatPlaats'))}"` })}
  ${sectieKop(tk('film'))}<div class="mkrnaast">${kiesVak(m, 'beeld', 'liggend', d.openen)}<div>${veld(m, 'film.minuten', { cijfers: true })}</div></div>${veld(m, 'film.titel')}
  <button class="mkrmeer" data-act="mkrMeer" aria-expanded="${!!d.meer}"><span><b>${tk('meer')}</b> <span class="zacht">${tk('meerWat')}</span></span>${svg(d.meer ? 'up' : 'down', 2.2)}</button>${d.meer ? meer(m) : ''}
  <p class="poort-fout" id="mkr-fout" role="alert"${onder ? '' : ' hidden'}>${onder}</p>
  <div class="acts">${button({ label: tk(d.bezig ? 'bezig' : 'bekijken'), act: 'mkrBekijk', variant: 'pri', attrs: uit })}${Array.isArray(d.fout) && kanLater(m) ? button({ label: tk(d.bezig ? 'bezig' : 'later'), act: 'mkrLater', attrs: uit }) : ''}</div>
  ${m.gewijzigd || !m.nieuw ? `<div class="acts">${m.gewijzigd ? button({ label: tk(d.gooi ? 'gooiZeker' : m.nieuw ? 'opnieuwBeginnen' : 'gooiWeg'), act: 'mkrGooi', attrs: uit }) : ''}
  ${m.opOntdek ? button({ label: tk('eraf'), act: 'mkrEraf', attrs: uit }) : ''}${m.nieuw ? '' : button({ label: tk(d.zeker ? 'wegZeker' : 'weg'), act: 'mkrWeg', variant: 'dng', attrs: uit })}</div>${m.nieuw ? '' : `<p class="small">${tk(m.opOntdek ? 'erafUitleg' : 'wegUitleg')}</p>`}` : ''}`, { smal: true });
}
/** De melding onderaan weg, zonder opnieuw te tekenen: je bent aan het typen. */
export function zetFoutWeg() { const el = $('#mkr-fout'); if (el) { el.hidden = true; el.textContent = '' } }
