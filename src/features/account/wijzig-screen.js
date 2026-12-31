// De vensters 'Nieuw wachtwoord' en 'Ander e-mailadres' (Instellingen → Account), en daarna de code uit je mail. Alleen tekenen. Wat je typt staat alleen in het
// veld zelf, dus terwijl je bezig bent verandert er alleen iets aan de knop, het rondje en de regel eronder: wijzig-actions.js.
import { $ } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { openSheet } from '../../core/sheets.js';
import { CODE_CIJFERS } from '../../core/auth/project.js';
import { codeVak } from '../../ui/codevak.js';
import { invulVeld, invulVenster } from '../../ui/invulveld.js';
import { MAX_WACHTWOORD, MIN_WACHTWOORD } from './logic.js';
import { nuAdres } from './wijzig-logic.js';

const w = (sleutel, extra) => t('account.wijzig.' + sleutel, extra);
export const foutTekst = soort => (soort ? t('account.fout.' + soort, { n: soort === 'lang' ? MAX_WACHTWOORD : MIN_WACHTWOORD }) : '');
/** Wat er op de knop van een venster staat: in rust, bezig en klaar. */
export const KNOP = { wachtwoordAnders: ['opslaan', 'opslaanBezig', 'opgeslagen'], adresAnders: ['stuurCode', 'stuurCodeBezig', 'verstuurd'], adresCode: ['verder', 'verderBezig', 'veranderd'] };
const knop = d => ({ tekst: w(KNOP[d.k][d.bezig ? 1 : 0]), stand: d.bezig ? 'bezig' : 'rust' });

/** Je adres erbij, onzichtbaar: zo weet je wachtwoordbeheerder van welk account dit wachtwoord is. */
const vanWie = () => `<input type="text" name="username" autocomplete="username" value="${esc(nuAdres())}" hidden>`;
const wachtwoord = (veld, naam, soort, toets = 'go') => invulVeld({ id: 'wz-' + veld, naam: w(naam), type: 'password', attrs: { name: veld, autocomplete: soort, enterkeyhint: toets } });
const venster = (d, wat) => openSheet(invulVenster({ id: 'wz', fout: foutTekst(d.fout), knop: knop(d), ...wat }));

/** desc: {bezig, fout} */
export const drawWachtwoord = d => venster(d, {
  titel: t('account.kop.nieuw'), uitleg: `${t('account.wachtwoordEis', { n: MIN_WACHTWOORD })} ${w('toestellen')}`,
  velden: vanWie() + wachtwoord('nu', 'nu', 'current-password', 'next') + wachtwoord('nieuw', 'nieuw', 'new-password')
});
/** Hier vragen we ook je wachtwoord: met een ander adres kun je een account overnemen, dus een open telefoon alleen is niet genoeg. */
export const drawAdres = d => venster(d, {
  titel: t('account.anderAdres'), uitleg: w('adresUitleg', { email: nuAdres() }),
  velden: invulVeld({ id: 'wz-email', naam: w('adres'), type: 'email', leeg: t('account.adresLeeg'), attrs: { name: 'email', autocomplete: 'email', inputmode: 'email', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'next' } }) + wachtwoord('nu', 'jouw', 'current-password')
});
/** desc: {adres: waar de code naartoe ging, vraagt: het oude adres als de server ook die code wil} */
export const drawAdresCode = d => venster(d, {
  titel: t('account.kop.code'), uitleg: d.vraagt ? w('codeOok', { email: d.vraagt }) : t('account.codeNaar', { email: d.adres }),
  velden: codeVak({ id: 'wz-code', naam: t('account.veld.code'), aantal: CODE_CIJFERS }),
  links: `<p class="ivlinks"><button type="button" data-act="adresOpnieuw"><span>${t('account.opnieuw')}</span></button><button type="button" data-act="back">${t('account.anderAdres')}</button></p>`
});

export const formulier = () => $('#wz');
/** Wat er nu in de velden staat. */
export const waarden = () => Object.fromEntries([...formulier().querySelectorAll('input:not([hidden])')].map(i => [i.id.slice(3), i.value]));
