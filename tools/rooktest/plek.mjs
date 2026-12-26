// Hulpjes voor adressen.mjs en bezoek.mjs: waar staat een tabblad (tabbladen-chrome.mjs), en klikken zoals een mens.
import { sleep } from './tabbladen-chrome.mjs';

export const gelijk = (wat, echt, moet) => { if (JSON.stringify(echt) !== JSON.stringify(moet)) throw new Error(`${wat}: ${JSON.stringify(echt)}, verwacht ${JSON.stringify(moet)}`) };
export const WAAR = `const m=await import('/src/core/sheets.js'),st=m.stapel().map(d=>d.k+(d.cur?':'+d.cur.f.id:d.id!=null?':'+d.id:d.y?':'+d.y:''));return [location.pathname,document.title,st.join(' ')]`;
/** Waar is het tabblad? [adres, titel, open vensters]. Wacht tot dat zo is, en controleert dat ook wat je ziet klopt. → de tab die in beeld staat */
export async function op(t, adres, vensters = '', titel) {
  let nu; for (let i = 0; i < 60; i++) { nu = await t.ev(WAAR); if (nu[0] === adres && nu[2] === vensters && (titel === undefined || nu[1] === titel)) break; await sleep(50) }
  gelijk('waar', titel === undefined ? [nu[0], nu[2]] : [nu[0], nu[2], nu[1]], titel === undefined ? [adres, vensters] : [adres, vensters, titel]);
  // ook in beeld: een venster dat dicht is, is na het wegglijden echt weg
  let zicht; for (let i = 0; i < 30; i++) { zicht = await t.ev(`return [!$('#sheet').hidden,$('#sheet').classList.contains('open'),[...document.querySelectorAll('#main>section')].filter(x=>!x.hidden).map(x=>x.id).join()]`); if (zicht[0] === !!vensters && zicht[1] === !!vensters) break; await sleep(40) }
  gelijk('venster in beeld', zicht.slice(0, 2), [!!vensters, !!vensters]); return zicht[2];
}
/** Klikken zoals een mens, met de muis op die plek: dus pas als het openingsscherm weg is, en de knop stilstaat. Tekende de app het scherm intussen opnieuw
 *  (er kwamen filmgegevens binnen), dan de nieuwe knop: de oude staat nergens meer, en dan klikte de proef linksboven in de hoek. Begon het scherm daarbij weer
 *  bovenaan, dan eerst nog eens naar de knop toe: anders klikte de proef onder de rand. */
export const klik = (t, sel, extra = {}) => t.ev(`await tot(()=>!$('#intro'));let e=$(${JSON.stringify(sel)});if(!e)throw new Error('geen knop: '+${JSON.stringify(sel)});const erheen=()=>e.scrollIntoView({block:'center'}),mid=r=>[r.left+r.width/2,r.top+r.height/2],binnen=([x,y])=>x>=0&&y>=0&&x<innerWidth&&y<innerHeight;erheen();await w(60);const waar=()=>{if(!e.isConnected)e=$(${JSON.stringify(sel)})||e;return e.getBoundingClientRect()};let r=waar();for(let i=0;i<20;i++){await w(40);const n=waar(),stil=n.left===r.left&&n.top===r.top;r=n;if(stil&&binnen(mid(r)))break;if(stil)erheen()}return mid(r)`)
  .then(async ([x, y]) => { for (const type of ['mousePressed', 'mouseReleased']) await t.doe('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...extra }) });
export const toets = async (t, key, code = { Escape: 27, Enter: 13, Tab: 9 }[key]) => { for (const type of ['rawKeyDown', 'keyUp']) await t.doe('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code }) };
