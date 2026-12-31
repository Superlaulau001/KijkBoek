// Een account maken met je filmpas (features/account/maken-*.js), voor de browserproeven: van stap naar stap, zoals iemand het intikt. Alles hier is code die in
// de pagina draait (ev in tabbladen-chrome.mjs), op het scherm van de eerste stap. De code uit de mail is die van nepleden.mjs.
import { CODE } from './nepleden.mjs';

/** typ(veld, tekst) = invullen alsof je typt. verder(veld) = de hoofdknop, en wachten tot dat veld er is (een dubbeltik telt niet, dus eerst even wachten). */
export const TYPEN = `globalThis.typ=(s,v)=>{const e=$(s);if(!e)throw new Error('geen veld: '+s);e.focus();e.value=v;e.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText'}))};
globalThis.verder=async s=>{await w(330);click('#p-knop');if(s)await tot(()=>$(s))};`;
export const NOOR = { naam: 'Noor Visser', gebruikersnaam: '', kleur: 4, dag: '14', maand: '3', jaar: '1998', wie: 'iedereen', email: 'noor@voorbeeld.example', wachtwoord: 'film1234' };
const zet = (veld, v) => (v ? `typ('#p-${veld}',${JSON.stringify(v)});` : '');
const STAPPEN = ['registreren', 'geboren', 'gegevens', 'code', 'binnen'];
/** Naar 'geboren', 'gegevens', 'code' of 'binnen'. anders: wat er anders is dan bij NOOR. vanaf: de stap waar je nu bent. */
export function naarStap(stap, anders = {}, vanaf = 'registreren') {
  const p = { ...NOOR, ...anders }, l = [`await tot(()=>$('#p-gebruikersnaam'));${zet('naam', p.naam)}${zet('gebruikersnaam', p.gebruikersnaam)}click('[data-paskleur="${p.kleur}"]');await verder('#p-dag');`,
    `${zet('dag', p.dag)}${zet('maand', p.maand)}${zet('jaar', p.jaar)}click('[data-wieziet="${p.wie}"]');await verder('#p-email');`,
    `${zet('email', p.email)}${zet('wachtwoord', p.wachtwoord)}await verder('#p-code');`, `typ('#p-code','${CODE}');await tot(()=>$('#poort').hidden,9000);`];
  return TYPEN + l.slice(STAPPEN.indexOf(vanaf), STAPPEN.indexOf(stap)).join('');
}
