import { defineConfig } from 'vite';

export default defineConfig({
  // relatieve paden: werkt in de submap van GitHub Pages (/KijkBoek/) én straks in Capacitor
  base: './',
  build: { outDir: 'dist', emptyOutDir: true },
  server: { host: true } // ook bereikbaar vanaf je iPhone op hetzelfde wifi-netwerk
});
