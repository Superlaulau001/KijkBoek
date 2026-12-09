// 6-maandenregel (core/tmdb/bewaar.js): naam en foto van je favoriete makers komen van TMDB.
// Los bestand zonder DOM, zodat het in node --test te testen is.
import { moetVerversen } from '../../core/tmdb/bewaar.js';

/** Makers waarvan naam en foto opnieuw opgehaald moeten worden (gespreid tussen 120 en 150 dagen; zonder datum: nu). */
export const makersTeVerversen = (L, nu = Date.now()) => L.filter(p => moetVerversen({ at: p.opgehaald }, 'p' + p.id, nu));
