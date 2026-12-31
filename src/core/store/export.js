// 'Al je gegevens in één object' (Mijn gegevens downloaden, AVG; ook de backup van features/dev). Zelfde vorm als de
// backup (versie 2); swipeNee, instellingen, mascotte, import en overMij (je foto, naam, zin en de kleur van je filmpas) kwamen er later bij (oude backups zonder die velden blijven geldig).
// 'app' is alleen ter informatie: bij het terugzetten kijkt niets ernaar (oudere backups heten nog 'KijkBoek').
import { alleInstellingen } from '../settings.js';
import { APP_NAME } from '../../app.config.js';

export const exportVan = store => ({
  app: APP_NAME, versie: 2, gemaakt: new Date().toISOString(),
  films: store.films.all(), lijsten: store.lists.all(),
  diensten: store.prefs.get('diensten', []), mensen: store.prefs.get('mensen', []),
  swipeNee: store.prefs.get('swipeNee', []), mascotte: store.prefs.get('mascotte', null), import: store.prefs.get('import', null),
  overMij: { foto: store.prefs.get('profielfoto', ''), naam: store.prefs.get('profielnaam', ''), zin: store.prefs.get('profielzin', ''), paskleur: store.prefs.get('paskleur', null) }, instellingen: alleInstellingen()
});
