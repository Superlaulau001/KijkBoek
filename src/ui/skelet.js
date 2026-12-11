// Plaatshouders tijdens het laden: grijze blokjes in dezelfde vorm als de echte kaarten,
// zodat het scherm niet leeg is en niet verspringt als de films binnenkomen.
import { t } from '../core/i18n/index.js';

const GCARD = '<div class="gcard skelet" aria-hidden="true"><span class="po"></span><span class="skelet-regel"></span></div>';
const DCARD = '<div class="dcard skelet" aria-hidden="true"><div class="dpo"><span class="po"></span></div><div class="dt"><span class="skelet-regel"></span><span class="skelet-regel kort"></span></div></div>';
const RIJ = '<li><div class="row skelet" aria-hidden="true"><span class="po"></span><span class="t"><span class="skelet-regel"></span><span class="skelet-regel kort"></span></span></div></li>';
const status = inhoud => `<div role="status" aria-label="${t('ui.laden')}">${inhoud}</div>`;

/** Raster van posterkaarten (zoals Zoeken → filters). */
export const skeletRaster = (n = 9) => status(`<div class="grid3">${GCARD.repeat(n)}</div>`);
/** Lijst van brede kaarten (zoals de planken op Ontdek). */
export const skeletLijst = (n = 3) => status(DCARD.repeat(n));
/** Lijst van filmrijen (zoals de zoekresultaten). */
export const skeletRijen = (n = 6) => status(`<ul class="list">${RIJ.repeat(n)}</ul>`);
