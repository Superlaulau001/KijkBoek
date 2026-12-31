// 'Wie ziet je films?': een keuze die bij een nieuwe pas hoort. Hij staat op de inlogpoort (features/account/maken-screen.js), en als je in Instellingen een pas maakt
// (vorm.js). Tikken komt binnen als data-wieziet (features/account/maken-actions.js).
import { t } from '../../core/i18n/index.js';
import { pilKeuze, zetPilUitleg } from '../../ui/pil.js';

const tekst = k => t('account.pas.' + k), uitleg = open => tekst('zietUitleg.' + (open ? 'iedereen' : 'vrienden'));
export const wieKeuze = (id, open) => pilKeuze({ id, vraag: tekst('wie'), uitleg: uitleg(open), keuzes: ['iedereen', 'vrienden'].map(k => ({ tekst: tekst('ziet.' + k), attr: `data-wieziet="${k}"`, aan: (k === 'iedereen') === !!open })) });
export const zetWieUitleg = (id, open) => zetPilUitleg(id, uitleg(open));
