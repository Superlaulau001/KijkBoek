// 'Deze pagina bestaat niet': een adres dat de app niet kent (core/adres.js), of een link naar een film of maker die TMDB niet (meer) heeft.
import { t } from '../core/i18n/index.js';
import { openScherm } from './scherm.js';
import { button } from './button.js';

export const openOnbekend = () => openScherm({ titel: t('ui.geenPagina') }, `<div class="empty"><b>${t('ui.geenPaginaKop')}</b>${t('ui.geenPaginaUitleg')}</div>
  <div class="acts">${button({ label: t('ui.naarStart'), act: 'naarStart', variant: 'pri' })}</div>`);
