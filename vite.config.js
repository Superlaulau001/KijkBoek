import { defineConfig } from 'vite';
import pwaPlugin from './tools/pwa-plugin.js';

export default defineConfig({
  // relatieve paden: werkt in de submap van GitHub Pages (/KijkBoek/) én straks in Capacitor
  base: './',
  build: { outDir: 'dist', emptyOutDir: true },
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
