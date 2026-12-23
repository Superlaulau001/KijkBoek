// Jij, als persoon tussen je vrienden: het gele rondje met de eerste letter van je weergavenaam. Zonder profiel de J van 'Jij'.
import { t } from '../../core/i18n/index.js';
import { bekendProfiel } from '../../core/gedeeld/profiel.js';

/** Jouw id tussen de personen. Met een dubbele punt: die mag niet in een gebruikersnaam, dus niemand anders kan zo heten. */
export const JIJ = ':jij';
export const ikPersoon = () => ({ id: JIJ, jij: true, naam: bekendProfiel()?.weergavenaam || t('vrienden.ik') });
