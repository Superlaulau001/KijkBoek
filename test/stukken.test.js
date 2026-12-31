// Een pagina in stukken (zetStukken in core/dom.js): alleen wat anders is wordt vervangen, zodat de titel en de knoppen van een tab blijven staan als er iets
// binnenkomt. De pagina is hier nagemaakt: net genoeg om kinderen toe te voegen en weg te halen.
import { test } from 'node:test';
import assert from 'node:assert/strict';

class Vak {
  constructor(tekst = '') { this.tekst = tekst; this.childNodes = []; this.ouder = null; }
  get firstChild() { return this.childNodes[0] || null } get lastChild() { return this.childNodes[this.childNodes.length - 1] || null }
  naast(ver) { const l = this.ouder.childNodes; return l[l.indexOf(this) + ver] || null } get previousSibling() { return this.naast(-1) } get nextSibling() { return this.naast(1) }
  replaceChildren() { this.childNodes.forEach(n => { n.ouder = null }); this.childNodes = [] }
  set innerHTML(html) { this.replaceChildren(); this.insertAdjacentHTML('beforeend', html) }
  insertAdjacentHTML(waar, html) {
    const vak = waar === 'beforebegin' ? this.ouder : this, i = waar === 'beforebegin' ? vak.childNodes.indexOf(this) : vak.childNodes.length;
    vak.childNodes.splice(i, 0, ...[...html.matchAll(/<(\w+)>(.*?)<\/\1>/g)].map(m => Object.assign(new Vak(m[0]), { ouder: vak })));
  }
  remove() { if (!this.ouder) return; const l = this.ouder.childNodes; l.splice(l.indexOf(this), 1); this.ouder = null }
}
globalThis.document = { body: null, activeElement: null, addEventListener() {} };
const { vergeetHtml, zetHtml, zetStukken } = await import('../src/core/dom.js');
const tekst = m => m.childNodes.map(n => n.tekst).join(''), KOP = '<b>Chat</b>', KNOPPEN = '<i>1</i><i>2</i>';

test('alleen het stuk dat anders is wordt vervangen', () => {
  const m = new Vak(); assert.equal(zetStukken(m, [KOP, KNOPPEN, '', '<p>laden</p>']), true); assert.equal(tekst(m), KOP + KNOPPEN + '<p>laden</p>');
  const eerst = [...m.childNodes]; assert.equal(zetStukken(m, [KOP, KNOPPEN, '', '<p>laden</p>']), false); assert.deepEqual(m.childNodes, eerst);
  assert.equal(zetStukken(m, [KOP, KNOPPEN, '<u>melding</u>', '<p>er</p><p>is</p>']), true);
  assert.equal(tekst(m), `${KOP}${KNOPPEN}<u>melding</u><p>er</p><p>is</p>`); assert.ok(eerst.slice(0, 3).every((n, i) => n === m.childNodes[i]), 'de titel en de knoppen zijn nog dezelfde');
  zetStukken(m, ['<b>Groepen</b>', KNOPPEN, '', '<p>er</p><p>is</p>']); assert.equal(tekst(m), `<b>Groepen</b>${KNOPPEN}<p>er</p><p>is</p>`); assert.equal(m.childNodes[1], eerst[1]);
});

test('alles nieuw als er intussen iets anders in stond, of als erom gevraagd wordt', () => {
  const m = new Vak(), stukken = [KOP, '<p>a</p>']; zetStukken(m, stukken); zetHtml(m, '<b>leeg</b>'); assert.equal(tekst(m), '<b>leeg</b>');
  assert.equal(zetStukken(m, stukken), true); assert.equal(tekst(m), KOP + '<p>a</p>'); const eerst = m.childNodes[0];
  vergeetHtml(m); assert.equal(zetStukken(m, stukken), true); assert.notEqual(m.childNodes[0], eerst);
  m.childNodes[1].remove(); assert.equal(zetStukken(m, stukken), true); assert.equal(tekst(m), KOP + '<p>a</p>');
  zetStukken(m, [KOP]); assert.equal(tekst(m), KOP); assert.equal(zetHtml(m, KOP), true, 'daarna weet zetHtml dat het zelf weer alles neerzet');
});
