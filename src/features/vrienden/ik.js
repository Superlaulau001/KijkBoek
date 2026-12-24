// Jij, als persoon tussen je vrienden: het gele rondje met de eerste letter van je weergavenaam. Zonder profiel de J van 'Jij'.
import { APP_NAME } from '../../app.config.js';
import { t } from '../../core/i18n/index.js';
import { bekendProfiel } from '../../core/gedeeld/profiel.js';
import { heeftGoud } from '../import/goud.js';

/** Jouw id tussen de personen. Met een dubbele punt: die mag niet in een gebruikersnaam, dus niemand anders kan zo heten. */
export const JIJ = ':jij';
export const ikPersoon = () => ({ id: JIJ, jij: true, naam: bekendProfiel()?.weergavenaam || t('vrienden.ik'), goud: heeftGoud() });

/** Fillem zelf: stuurt het bericht met de uitslag van de filmquiz, en het bericht aan wie er won. Er valt geen profiel te openen en niets te melden. */
export const FILLEM = ':fillem';
export const fillemPersoon = () => ({ id: FILLEM, naam: APP_NAME, gebruikersnaam: '', vriend: false, prive: false, status: null, fillem: true });
