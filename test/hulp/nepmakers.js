// Een nagebootste server voor het makersscherm: de tabellen makers, makers_items, maker_vragen en maker_weken, en de bak 'ontdek'. Hij bewaakt dezelfde
// regels als de echte (migratie 25, 26 en 56), zodat een test valt over wat de database ook zou weigeren. Voor de tests (als fetch van supabase-js) en voor
// de browserproef tools/rooktest/makers.mjs.
const SLEUTELS = { makers: ['id'], makers_items: ['id'], maker_vragen: ['maker_id', 'nr'], maker_weken: ['maandag'] };
const PAD = /^[a-z0-9][a-z0-9/_-]*\.(webp|jpg|png)$/, LINK = /^https:\/\/\S+$/, mag = (x, regel) => x == null || regel.test(x), kort = (x, n) => x == null || [...x].length <= n;
const REGELS = {
  makers: r => r.voornaam && r.achternaam && r.toestemming_op && kort(r.voornaam, 40) && kort(r.achternaam, 60) && kort(r.woonplaats, 60) && kort(r.citaat_nl, 240) && kort(r.over_nl, 400) && mag(r.foto, PAD) && mag(r.foto_klein, PAD) && mag(r.link, LINK)
    && (r.leeftijd == null || (r.leeftijd >= 16 && r.leeftijd <= 120)) && (!r.gepubliceerd || (r.foto && r.citaat_nl)),
  makers_items: (r, t) => r.toestemming_op && t.makers.some(m => m.id === r.maker_id) && mag(r.beeld, PAD) && mag(r.link, LINK) && kort(r.titel, 100) && kort(r.zin_nl, 200) && (r.minuten == null || (r.minuten >= 1 && r.minuten <= 600)) && (!r.gepubliceerd || (r.titel && r.beeld && r.minuten)),
  maker_vragen: (r, t) => r.nr >= 1 && r.nr <= 3 && r.vraag_nl && r.antwoord_nl && t.makers.some(m => m.id === r.maker_id),
  maker_weken: (r, t) => new Date(r.maandag + 'T12:00:00Z').getUTCDay() === 1 && t.makers.some(m => m.id === r.maker_id)
};

/** mag: is deze gebruiker beheerder? → {t: de tabellen, bak: {pad: aantal bytes}, log, stuk, antwoord()} */
export function nepMakers({ beheerder = true } = {}) {
  let teller = 0;
  const s = {
    t: { makers: [], makers_items: [], maker_vragen: [], maker_weken: [] }, bak: {}, log: [], beheerder,
    stuk: null,   // fn(regel uit log) → 'voor' (het verzoek komt niet aan), 'na' (het komt wel aan, maar het antwoord niet) of niets
    /** Een verzoek → {status, json}, of null als het hier niet hoort. Gooit een TypeError als het 'misgaat', net als fetch. */
    antwoord({ methode, url, tekst, bytes = 0 }) {
      const u = new URL(url), pad = u.pathname, regel = methode + ' ' + pad.replace('/rest/v1/', '').replace(/^\/storage\/v1\/object\/ontdek\//, 'bak/') + (tekst?.includes('"gepubliceerd":true') ? ' plaatsen' : '');
      if (!pad.startsWith('/storage/v1/object/ontdek/') && !SLEUTELS[pad.replace('/rest/v1/', '')]) return null;
      s.log.push(regel); const mis = s.stuk?.(regel);
      if (mis === 'voor') throw new TypeError('Failed to fetch');
      const r = pad.startsWith('/storage') ? s.beeld(decodeURIComponent(pad.slice('/storage/v1/object/ontdek/'.length)), bytes) : s.tabel(methode, pad.replace('/rest/v1/', ''), u.searchParams, tekst ? JSON.parse(tekst) : null);
      if (mis === 'na') throw new TypeError('Failed to fetch');
      return r;
    },
    beeld(pad, bytes) {
      if (!s.beheerder) return { status: 400, json: { statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy' } };
      if (s.bak[pad] !== undefined) return { status: 400, json: { statusCode: '409', error: 'Duplicate', message: 'The resource already exists' } };
      if (bytes > 2097152) return { status: 400, json: { statusCode: '413', error: 'Payload too large', message: 'The object exceeded the maximum allowed size' } };
      s.bak[pad] = bytes; return { status: 200, json: { Key: 'ontdek/' + pad, Id: 'x' } };
    },
    tabel(methode, naam, vraag, body) {
      const t = s.t, past = r => [...vraag].every(([k, v]) => { const [, op, w] = /^(eq|gt)\.(.*)$/.exec(v) || []; return !op || (op === 'eq' ? String(r[k]) === w : r[k] > +w) });
      if (methode === 'GET') {
        const rijen = s.beheerder ? [...t[naam]].filter(past) : [];
        if (naam === 'maker_weken') rijen.sort((a, b) => (a.maandag < b.maandag ? -1 : 1)); else rijen.reverse();
        return { status: 200, json: naam !== 'makers' ? rijen : rijen.map(m => ({ ...m, maker_vragen: t.maker_vragen.filter(v => v.maker_id === m.id), makers_items: t.makers_items.filter(f => f.maker_id === m.id) })) };
      }
      if (methode === 'POST') {
        if (!s.beheerder) return { status: 403, json: { code: '42501', message: 'new row violates row-level security policy' } };
        const nieuw = [body].flat().map(b => { const was = t[naam].find(r => SLEUTELS[naam].every(k => r[k] === b[k])); return [was, { ...(was || { created_at: new Date(1.8e12 + ++teller * 1000).toISOString(), ...(naam.startsWith('makers') && { gepubliceerd: false }) }), ...b }] });
        if (!nieuw.every(([, r]) => REGELS[naam](r, t))) return { status: 400, json: { code: '23514', message: 'violates check constraint' } };
        for (const [was, r] of nieuw) if (was) Object.assign(was, r); else t[naam].push(r);
        return { status: 201, json: null };
      }
      const raak = s.beheerder ? t[naam].filter(past) : [];
      if (methode === 'PATCH') {
        if (!raak.every(r => REGELS[naam]({ ...r, ...body }, t))) return { status: 400, json: { code: '23514', message: 'violates check constraint' } };
        raak.forEach(r => Object.assign(r, body)); return { status: 200, json: raak.map(r => ({ id: r.id })) };
      }
      t[naam] = t[naam].filter(r => !raak.includes(r));
      if (naam === 'makers') for (const k of ['makers_items', 'maker_vragen', 'maker_weken']) t[k] = t[k].filter(r => !raak.some(m => m.id === r.maker_id));
      return { status: 204, json: null };
    },
    /** De serverfunctie ontdek() (migratie 25 en 33), zonder filmhuizen. */
    ontdek(dag) {
      const twee = (nl, en) => (nl || en ? { nl: nl || en, en: en || nl } : null), goed = s.t.makers.filter(m => m.gepubliceerd && s.t.makers_items.some(f => f.maker_id === m.id && f.gepubliceerd)), van = r => goed.some(m => m.id === r.maker_id);
      const nu = new Date(dag + 'T12:00:00Z'), maandag = new Date(nu - ((nu.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10), w = s.t.maker_weken.filter(x => x.maandag <= maandag && van(x)).sort((a, b) => (a.maandag < b.maandag ? 1 : -1))[0];
      return { dag, week: w ? { maandag: w.maandag, maker_id: w.maker_id, loopt: w.maandag === maandag } : null, klas: null, huizen: [], vertoningen: [],
        makers: goed.map(m => ({ id: m.id, voornaam: m.voornaam, achternaam: m.achternaam, leeftijd: m.leeftijd, woonplaats: m.woonplaats, foto: m.foto, foto_klein: m.foto_klein, link: m.link, citaat: twee(m.citaat_nl, m.citaat_en), over: twee(m.over_nl, m.over_en),
          vragen: s.t.maker_vragen.filter(v => v.maker_id === m.id).map(v => ({ vraag: twee(v.vraag_nl, v.vraag_en), antwoord: twee(v.antwoord_nl, v.antwoord_en), tmdb_id: v.tmdb_id })) })),
        films: s.t.makers_items.filter(f => f.gepubliceerd && van(f)).map(f => ({ id: f.id, maker_id: f.maker_id, titel: f.titel, minuten: f.minuten, zin: twee(f.zin_nl, f.zin_en), beeld: f.beeld, link: f.link })) };
    },
    /** Wat iedereen op Ontdek ziet: makers en hun film allebei geplaatst. */
    zichtbaar: () => s.t.makers.filter(m => m.gepubliceerd && s.t.makers_items.some(f => f.maker_id === m.id && f.gepubliceerd)).map(m => m.voornaam)
  };
  return s;
}
/** De nepserver als fetch, voor een echte supabase-js. */
export const nepFetch = s => async (url, o = {}) => {
  const b = o.body, bestand = b instanceof FormData ? [...b.values()].find(x => x instanceof Blob) : null;
  const r = s.antwoord({ methode: o.method || 'GET', url: String(url), tekst: typeof b === 'string' ? b : '', bytes: bestand?.size || 0 });
  if (!r) throw new Error('onbekend verzoek: ' + url);
  return new Response(r.json === null ? null : JSON.stringify(r.json), { status: r.json === null && r.status === 201 ? 201 : r.status, headers: { 'Content-Type': 'application/json' } });
};
