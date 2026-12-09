// Leeftijdsfilter: altijd volgens de Kijkwijzer (NL), ook als de regio US is.
// Pas als MPAA wordt toegevoegd (zie docs/later.md) gaat dit per land.
export const CERT_LAND = 'NL';

/** TMDB-parameters voor 'geschikt tot en met leeftijd' cert (Kijkwijzer: AL, 6, 9, 12, 14, 16, 18). */
export const certParams = cert => ({ certification_country: CERT_LAND, 'certification.lte': cert });
