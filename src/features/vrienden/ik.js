// Jij, als persoon tussen je vrienden: het gele rondje met de eerste letter van je weergavenaam. Zonder profiel de J van 'Jij'.
import { t } from '../../core/i18n/index.js';
import { bekendProfiel } from '../../core/gedeeld/profiel.js';

export const ikPersoon = () => ({ id: 'jij', jij: true, naam: bekendProfiel()?.weergavenaam || t('vrienden.ik') });
