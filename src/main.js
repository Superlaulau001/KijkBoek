// Startpunt van de app. Tijdens de herbouw draait hier nog de oude code (src/legacy/);
// die wordt stap voor stap vervangen door modules in src/core, src/ui en src/features.
import './styles/tokens.css';
import './styles/base.css';
import './ui/ui.css';
import './legacy/app.css';
import './features/index.js';
import './legacy/app.js';
import { startPwa } from './core/pwa.js';

startPwa();
