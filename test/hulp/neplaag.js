// Een nagemaakte laag voor de tests die het spel van de filmquiz echt openen (features/quiz/spelen.js): elk vak dat hij zoekt bestaat, en onthoudt wat erin staat.
// Importeer dit na hulp/browser.js.
const maak = () => {
  const vakken = new Map(), stijl = {};
  return {
    textContent: '', innerHTML: '', className: '', dataset: {}, children: [], childNodes: [], firstChild: null, hidden: false, inert: false, scrollTop: 0, offsetHeight: 0, offsetWidth: 0, isConnected: true,
    style: { setProperty(k, v) { stijl[k] = v } }, stijl, addEventListener() {}, setAttribute() {}, removeAttribute() {}, getAttribute: () => null, contains: () => false, focus() {}, remove() {}, insertAdjacentHTML() {}, replaceChildren() {},
    querySelectorAll: () => [], querySelector: s => vakken.get(s) || vakken.set(s, maak()).get(s)
  };
};
let laatste = null;
document.body.insertAdjacentHTML = () => { laatste = maak(); laatste.querySelector('.qantwoorden').children = [1, 2, 3, 4].map(maak) };
Object.defineProperty(document.body, 'lastElementChild', { get: () => laatste });
/** De laag die het laatst openging. dataset.deel = 'voor', 'vraag', 'uitkomst', 'na' of 'stop'; van(vak) = wat er in dat vak staat. */
export const laag = () => ({ deel: laatste.dataset.deel, doek: laatste.dataset.doek, van: vak => laatste.querySelector(vak).innerHTML || laatste.querySelector(vak).textContent });
