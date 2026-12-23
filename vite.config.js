import { defineConfig } from 'vite';
import pwaPlugin from './tools/pwa-plugin.js';

export default defineConfig({
  // paden vanaf de hoofdmap: ook op een adres als /film/550 vindt de app zijn eigen bestanden (core/adres.js). In de iOS-app klopt dat ook.
  // In een submap werkt de website dus niet meer (het oude adres op GitHub Pages).
  base: '/',
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 600 },   // het grootste bestand is 504 kB; opsplitsen staat in docs/later.md
  // Ook bereikbaar vanaf je iPhone op hetzelfde wifi-netwerk, altijd op dezelfde link:
  // http://<naam-van-je-Mac>.local:5173 (vaste poort; '.local' blijft gelijk als het IP-adres verandert).
  // fs.deny: de server is op je wifi bereikbaar, dus echte backups (persoonsgegevens) en geheimen nooit serveren.
  // (De eerste vier zijn Vite's eigen standaard; die vervalt als je deny zelf invult.)
  server: {
    host: true, port: 5173, strictPort: true, allowedHosts: ['.local'],
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/backups/**'] }
  },
  plugins: [pwaPlugin()]
});
