// Tik op de statusbalk (iOS-app): soepel naar boven, zoals in andere apps (flags.tikBovenaan).
// iOS doet dat zelf alleen voor de hoofdpagina; KijkBoek scrolt in #scroller en in sheets (#panel).
// De plugin @capacitor/status-bar geeft de tik door als gebeurtenis 'statusTap' op window (alleen iOS;
// op het web geeft Safari zo'n tik niet door). Tikken op de tab waar je al bent gaat ook naar boven (core/shell.js).
import { flags } from '../flags.js';
import { $ } from './dom.js';

/** Bij de start aanroepen. */
export function startTikBovenaan() {
  if (flags.tikBovenaan) addEventListener('statusTap', naarBoven);
}

/** Open sheet naar boven, anders het scherm eronder. */
export function naarBoven() {
  const sheet = $('#sheet'), panel = $('#panel');
  const doel = sheet && !sheet.hidden && panel ? panel : $('#scroller');
  if (doel) doel.scrollTo({ top: 0, behavior: 'smooth' });
}
