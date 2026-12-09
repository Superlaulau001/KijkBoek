import { defineConfig } from 'vite';
import pwaPlugin from './tools/pwa-plugin.js';

export default defineConfig({
  // relatieve paden: werkt in de submap van GitHub Pages (/KijkBoek/) én straks in Capacitor
  base: './',
  build: { outDir: 'dist', emptyOutDir: true },
  // Ook bereikbaar vanaf je iPhone op hetzelfde wifi-netwerk, altijd op dezelfde link:
  // http://<naam-van-je-Mac>.local:5173 (vaste poort; '.local' blijft gelijk als het IP-adres verandert).
  server: { host: true, port: 5173, strictPort: true, allowedHosts: ['.local'] },
  plugins: [pwaPlugin()]
});
