// Over jou, bovenaan je profiel: je foto, je naam en een zin. Het zijn eigen gegevens (core/store, voorkeuren), dus alleen jij ziet ze.
import { store } from '../../core/store/index.js';
import { knip, alsTekst, sluitBeeld } from '../../core/beeld.js';
import { PROFIEL_MAX, FOTO_MAX } from '../../core/store/servervorm.js';
import { stuk, MAAT } from './uitsnede.js';

export const NAAM_MAX = PROFIEL_MAX, ZIN_MAX = PROFIEL_MAX;
const FOTO = /^data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/]+=*$/, isFoto = f => typeof f === 'string' && f.length <= FOTO_MAX && FOTO.test(f);
/** Je foto, om zo in het scherm te zetten, of ''. Alles wat geen plaatje is telt niet. */
export const mijnFoto = () => { const f = store.prefs.get('profielfoto', ''); return isFoto(f) ? f : '' };
const tekst = naam => { const s = store.prefs.get(naam, ''); return typeof s === 'string' ? s : '' };
export const mijnNaam = () => tekst('profielnaam');
export const mijnZin = () => tekst('profielzin');

/** Eén regel: zonder spaties eromheen, en nooit langer dan mag. Een halve emoji aan het eind valt eraf: die weigert de server. */
export const netjes = (s, max = PROFIEL_MAX) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max).replace(/[\uD800-\uDBFF]$/, '').trim();
/** Je naam en je zin bewaren. Alleen wat echt anders is; een naam die er niet bij zit (undefined) blijft zoals hij is. */
export async function zetWoorden({ naam, zin }) {
  if (naam !== undefined && netjes(naam) !== mijnNaam()) await store.prefs.set('profielnaam', netjes(naam));
  if (zin !== undefined && netjes(zin) !== mijnZin()) await store.prefs.set('profielzin', netjes(zin));
}
/** Het rondje uit de foto knippen en bewaren. foto = core/beeld.openBeeld, stand = uitsnede.js */
export async function zetFoto(foto, stand) {
  const beeld = await knip(foto, stuk(stand, foto), { b: MAAT, h: MAAT }, { max: FOTO_MAX * .7 });   // als tekst wordt hij een derde langer
  try { await store.prefs.set('profielfoto', await alsTekst(beeld.blob)) } finally { sluitBeeld(beeld) }
}
export const haalFotoWeg = () => store.prefs.set('profielfoto', '');
/** Uit een backup (features/dev): alleen wat je hier nog niet hebt. van = overMij in core/store/export.js */
export async function uitBackup({ foto, naam, zin }) {
  const woord = s => (typeof s === 'string' ? s : ''); await zetWoorden({ naam: mijnNaam() || woord(naam), zin: mijnZin() || woord(zin) });
  if (!mijnFoto() && isFoto(foto)) await store.prefs.set('profielfoto', foto);
}

/** Hoeveel hiervan staat alleen op dit toestel, omdat de server het nog niet aanneemt (flags.profielSync)? */
export const alleenHier = () => store.status().alleenHier;
