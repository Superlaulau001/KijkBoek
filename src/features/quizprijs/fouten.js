// Waarom versturen niet lukte, in gewone woorden. De soorten komen van de server (quiz_kaartje, migratie 40) of van het netwerk (core/gedeeld/rpc.js).
import { t } from '../../core/i18n/index.js';

export const FOUTEN = ['te-laat', 'al-ingevuld', 'dag', 'ongeldig', 'niet-gevonden', 'offline'];
/** Hierna valt er niets meer in te vullen: terug naar het gesprek, daar staat hoe het zit. */
export const KLAAR = ['te-laat', 'al-ingevuld', 'niet-gevonden'];
export const foutTekst = f => t('quizprijs.fout.' + (FOUTEN.includes(f) ? f : 'anders'));
