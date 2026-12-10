// 'Al je gegevens in één object' (Mijn gegevens downloaden, AVG; ook de backup van features/dev). Zelfde vorm als de
// backup (versie 2); swipeNee, instellingen en mascotte kwamen er later bij (oude backups zonder die velden blijven geldig).
// 'app' is een vaste herkenning van het bestandsformaat (features/dev controleert hem), geen weergavenaam.
import { alleInstellingen } from '../settings.js';

export const exportVan = store => ({
  app: 'KijkBoek', versie: 2, gemaakt: new Date().toISOString(),
  films: store.films.all(), lijsten: store.lists.all(),
  diensten: store.prefs.get('diensten', []), mensen: store.prefs.get('mensen', []),
  swipeNee: store.prefs.get('swipeNee', []), mascotte: store.prefs.get('mascotte', null), instellingen: alleInstellingen()
});
