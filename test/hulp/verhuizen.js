// Een klein venster legt de pagina eronder opzij in een tweede vak en haalt haar daarna terug (core/sheets.js, wissel). In het nep-toestel (hulp/browser.js) krijgt #panel
// hier vakken die kunnen verhuizen: wat verhuist, is weg waar het stond. Importeer dit na hulp/browser.js en vóór de app-bestanden.
export const bak = e => {
  let kinderen = []; const zet = (...n) => { for (const k of n) { k.uit?.(); kinderen.push(k); k.uit = () => { kinderen = kinderen.filter(x => x !== k) } } }, leeg = () => { for (const k of [...kinderen]) k.uit() };
  Object.defineProperties(e, { innerHTML: { get: () => kinderen.map(k => k.html).join(''), set: html => { leeg(); if (html) zet({ html }) } }, childNodes: { get: () => [...kinderen] }, firstChild: { get: () => kinderen[0] || null } });
  return Object.assign(e, { append: zet, replaceChildren: (...n) => { leeg(); zet(...n) }, remove() {}, prepend() {} });
};
bak(document.querySelector('#panel')); document.querySelector('#sheet').prepend = () => {}; document.createElement = () => bak({});
