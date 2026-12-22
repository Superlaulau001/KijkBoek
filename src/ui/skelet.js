// Plaatshouders tijdens het laden: grijze blokjes in dezelfde vorm als de echte kaarten,
// zodat het scherm niet leeg is en niet verspringt als de films binnenkomen.
import { t } from '../core/i18n/index.js';

/** Eén posterkaart, voor in een raster (Zoeken met een filter): films die nog onderweg zijn. */
export const skeletKaart = '<div class="gcard skelet" aria-hidden="true"><span class="po"></span><span class="skelet-regel"></span></div>';
const RIJ = '<li><div class="row skelet" aria-hidden="true"><span class="po"></span><span class="t"><span class="skelet-regel"></span><span class="skelet-regel kort"></span></span></div></li>';
const status = inhoud => `<div role="status" aria-label="${t('ui.laden')}">${inhoud}</div>`;

/** Lijst van filmrijen (zoals de zoekresultaten). */
export const skeletRijen = (n = 6) => status(`<ul class="list">${RIJ.repeat(n)}</ul>`);
