// Startpunt van de app. Tijdens de herbouw draait hier nog de oude code (src/legacy/);
// die wordt stap voor stap vervangen door modules in src/core, src/ui en src/features.
import './legacy/app.css';
import './legacy/app.js';
import { startPwa } from './core/pwa.js';

startPwa();
