import { defineConfig } from 'vite';
import pwaPlugin from './tools/pwa-plugin.js';
import { MIN_IOS } from './tools/ios-native.mjs';

// Alleen in de website voor test.fillem.nl zit Fillem's Cinema erbij (tools/website.mjs zet dit). De app weet dan dat de knop ergens heen gaat (core/bioscoop.js).
const cinema = process.env.CINEMA === '1';

export default defineConfig({
  // paden vanaf de hoofdmap: ook op een adres als /film/550 vindt de app zijn eigen bestanden (core/adres.js). In de iOS-app klopt dat ook.
  // In een submap werkt de website dus niet meer (het oude adres op GitHub Pages).
  base: '/',
  // chunkSizeWarningLimit: het grootste bestand is ruim 500 kB; opsplitsen staat in docs/later.md.
  // target: Vite rekent zelf op iOS 16.4, maar de app staat ook op iPhones met MIN_IOS. Wat die niet kent, schrijft de build om.
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 600, target: ['chrome111', 'edge111', 'firefox114', 'safari' + MIN_IOS, 'ios' + MIN_IOS] },
  // Ook bereikbaar vanaf je iPhone op hetzelfde wifi-netwerk, altijd op dezelfde link:
  // http://<naam-van-je-Mac>.local:5173 (vaste poort; '.local' blijft gelijk als het IP-adres verandert).
  // fs.deny: de server is op je wifi bereikbaar, dus echte backups (persoonsgegevens) en geheimen nooit serveren.
  // (De eerste vier zijn Vite's eigen standaard; die vervalt als je deny zelf invult.)
  server: {
    host: true, port: 5173, strictPort: true, allowedHosts: ['.local'],
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/backups/**'] }
  },
  define: { 'import.meta.env.CINEMA': JSON.stringify(cinema) },
  plugins: [pwaPlugin({ cinema })]
});
