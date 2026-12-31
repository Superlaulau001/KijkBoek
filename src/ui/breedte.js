// Ongeveer hoe breed een tekst is, zonder hem te tekenen. Genoeg om te weten of iets past: de css rekent er de lettergrootte mee uit (--b).
const LETTERS = [['ijlïI ', .26], ['’\'.,', .3], ['ftr()', .37], ['-1', .44], ['aáäåcçeéëksvxyzEFJL', .54], ['ABKPRSVXYZ023456789', .62], ['CDGHNOQU', .69], ['mwM', .83], ['W', .9]];
/** In keer de lettergrootte (SF Pro, halfvet). */
export const breedte = s => [...s].reduce((n, l) => n + (LETTERS.find(g => g[0].includes(l))?.[1] || .57), 0);
