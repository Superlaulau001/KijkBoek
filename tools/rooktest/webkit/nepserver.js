// Init-script voor de WebKit-probeer: de iOS-app nabootsen (Capacitor), ingelogd, met een nagebootste Supabase (sync, functie
// tmdb, vlaggen) en een nagebootste posterserver. Niets gaat naar buiten: elk verzoek naar supabase.co, themoviedb.org of
// image.tmdb.org krijgt hier een antwoord. Meet ook hoe lang de pagina vastzit (__meet).
(() => {
  const REF = 'ksqfctahbxokhbykkuwu';
  try {
    if (!localStorage.getItem('kb-account')) localStorage.setItem('kb-account', JSON.stringify({ id: '00000000-0000-4000-8000-000000000001', email: 'test@example.com' }));
    const sk = 'sb-' + REF + '-auth-token';
    if (!localStorage.getItem(sk)) localStorage.setItem(sk, JSON.stringify({ access_token: 'nep.nep.nep', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3e8, refresh_token: 'nep', user: { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', email: 'test@example.com' } }));
  } catch (e) {}
  // De app denkt dat hij in de iOS-app draait. Vast (niet te overschrijven): zodra de app een plugin laadt (core/levensloop:
  // @capacitor/app), zet @capacitor/core zelf isNativePlatform, en op de Mac is dat false. Dan stond de postercache uit en
  // laadde WebKit de (nep)posters rechtstreeks van image.tmdb.org.
  const NV = window.__nep || null;   // probeer.mjs --echt: een gewone browser met echte TMDB-gegevens en nagebootste vrienden (nepvrienden.js)
  const cap = {};
  Object.defineProperty(cap, 'isNativePlatform', { get: () => () => true, set: () => {}, enumerable: true });
  if (!NV) window.Capacitor = cap;

  // ---- meten: hoe lang zit de hoofdthread vast (tikken van 20 ms die te laat komen) ----
  const M = window.__meet = { blokken: [], tmdbAanroepen: 0, tmdbVerzoeken: 0, syncAanroepen: 0, posters: 0, blobs: 0, weg: new Set(), fouten: 0 };
  let vorige = performance.now();
  setInterval(() => { const n = performance.now(), te = n - vorige - 20; if (te > 50) M.blokken.push([Math.round(n), Math.round(te)]); vorige = n }, 20);
  M.reset = () => { M.blokken = [] };
  // hoeveel eigen records de app van IndexedDB leest (getAll, zonder de TMDB-cache 'meta'), vanaf het laden van de pagina
  M.lees = { keer: 0, records: 0 };
  for (const P of [IDBObjectStore.prototype, IDBIndex.prototype]) {
    const echtGetAll = P.getAll;
    P.getAll = function (...a) {
      const r = echtGetAll.apply(this, a), naam = (this.objectStore || this).name;
      if (naam !== 'meta') r.addEventListener('success', () => { M.lees.keer++; M.lees.records += (r.result || []).length });
      return r;
    };
  }
  M.stand = () => { const b = M.blokken.map(x => x[1]); return { max: b.length ? Math.max(...b) : 0, boven100: b.filter(x => x > 100).length, boven250: b.filter(x => x > 250).length, totaal: b.reduce((s, x) => s + x, 0) } };
  const cu = URL.createObjectURL.bind(URL), ru = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = b => { M.blobs++; return cu(b) }; URL.revokeObjectURL = u => { M.weg.add(u); return ru(u) };
  document.addEventListener('error', e => { if (e.target && e.target.matches && e.target.matches('img[data-pc]')) M.fouten++ }, true);
  // storing nabootsen: M.storing = server onbereikbaar (toestel denkt dat het online is); M.offline = ook navigator.onLine false
  // (zet weer online met M.offline = false en dispatchEvent(new Event('online')))
  M.storing = false; M.offline = false;
  try { Object.defineProperty(Navigator.prototype, 'onLine', { get: () => !M.offline, configurable: true }) } catch (e) {}
  // opstart-proef (scenario opstart): tikken en typen op vaste momenten na het openen, eenmalig (plan in wk-proef-tikken).
  // Per actie: hoeveel te laat hij aan de beurt kwam (de hoofddraad was bezet), hoe lang de afhandeling duurde en hoe lang
  // het vanaf het geplande moment duurde tot het volgende beeld.
  M.tikken = [];
  try {
    const plan = JSON.parse(localStorage.getItem('wk-proef-tikken') || 'null');
    if (plan) localStorage.removeItem('wk-proef-tikken');
    for (const [ms, soort, doel] of plan || []) setTimeout(() => {
      const t = performance.now(), r = { ms, soort, doel, teLaat: Math.round(t - ms) };
      const el = document.querySelector(soort === 'tik' ? doel : '#q'); r.gevonden = !!el;
      try { if (el && soort === 'tik') el.click(); else if (el) { el.focus(); el.value = doel; el.dispatchEvent(new Event('input', { bubbles: true })) } } catch (x) { r.fout = String(x) }
      r.afhandelen = Math.round(performance.now() - t);
      requestAnimationFrame(() => setTimeout(() => { r.totBeeld = Math.round(performance.now() - ms); M.tikken.push(r) }));
    }, ms);
  } catch (e) {}

  // ---- verzonnen TMDB-gegevens (altijd hetzelfde per id) ----
  const h = s => { let x = 2166136261; for (const c of String(s)) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619) } return x >>> 0 };
  const kort = id => ({ id, title: 'Film ' + id, original_title: 'Film ' + id, release_date: (1960 + id % 65) + '-0' + (1 + id % 9) + '-1' + (id % 9), poster_path: '/p' + id + '.jpg', backdrop_path: '/b' + id + '.jpg', vote_average: (id % 90) / 10, vote_count: id % 5000, adult: false });
  const reeks = (zaadje, n = 20) => Array.from({ length: n }, (_, i) => kort(1 + (h(zaadje + ':' + i) % 900000)));
  function film(id, params) {
    const f = kort(id);
    if (!params.append_to_response) return f;
    return Object.assign(f, {
      runtime: 80 + id % 80, overview: 'Beschrijving van film ' + id + '.', genres: [{ name: ['Drama', 'Comedy', 'Thriller', 'Horror', 'Action'][id % 5] }, { name: ['Romance', 'Crime', 'Mystery'][id % 3] }],
      translations: { translations: [{ iso_639_1: 'nl', iso_3166_1: 'NL', data: { overview: 'Beschrijving ' + id } }] },
      credits: { crew: [{ id: 1000 + id % 400, name: 'Regisseur ' + id % 400, job: 'Director', profile_path: '/r' + id % 400 + '.jpg' }], cast: Array.from({ length: 10 }, (_, i) => ({ id: 5000 + (id * 7 + i) % 3000, name: 'Acteur ' + (id * 7 + i) % 3000, character: 'Rol ' + i, profile_path: '/a' + (id * 7 + i) % 3000 + '.jpg' })) },
      'watch/providers': { results: { NL: { link: 'https://example.com', flatrate: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/n.jpg', display_priority: 1 }] } } },
      videos: { results: [] }, recommendations: { results: reeks('rec' + id, 12) }
    });
  }
  function tmdbData(pad, params) {
    let m;
    if ((m = /^\/movie\/(\d+)$/.exec(pad))) return film(+m[1], params);
    if (/^\/search\/movie$/.test(pad)) { const id = 1 + h(params.query || '') % 900000; return { page: 1, total_pages: 1, results: [Object.assign(kort(id), { title: params.query, original_title: params.query, release_date: (params.primary_release_year || '2000') + '-05-05' })] } }
    if (/^\/search\//.test(pad)) return { page: 1, total_pages: 1, results: [] };
    if ((m = /^\/person\/(\d+)$/.exec(pad))) return { id: +m[1], name: 'Persoon ' + m[1], biography: '', profile_path: '/a' + m[1] + '.jpg', known_for_department: 'Acting' };
    if (/^\/person\/\d+\/movie_credits$/.test(pad)) return { cast: reeks('pc' + pad, 30).map(x => ({ ...x, character: 'Rol' })), crew: [] };
    if (/\/reviews$/.test(pad)) return { page: 1, total_pages: 0, results: [] };
    if (/^\/collection\//.test(pad)) return { id: 1, name: 'Reeks', parts: reeks('col' + pad, 4) };
    if (/^\/watch\/providers/.test(pad)) return { results: [] };
    return { page: +(params.page || 1), total_pages: 5, total_results: 100, results: reeks(pad + JSON.stringify(params)) };
  }

  // ---- antwoorden ----
  const slaap = ms => new Promise(r => setTimeout(r, ms));
  const json = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'Content-Type': 'application/json' } });
  const iso = () => new Date().toISOString().replace('Z', '000+00:00');
  let pngBlob = null;
  async function poster() {
    if (!pngBlob) { const c = document.createElement('canvas'); c.width = 92; c.height = 138; const g = c.getContext('2d'); g.fillStyle = '#865'; g.fillRect(0, 0, 92, 138); pngBlob = await new Promise(r => c.toBlob(r, 'image/png')) }
    return new Response(pngBlob, { status: 200, headers: { 'Content-Type': 'image/png' } });
  }
  /** Welke films je zelf hebt, zodat de nagebootste vrienden er een deel van zagen: [[id, cijfer, op je kijklijst]]. */
  function onthoudFilms(rijen) {
    try { const m = new Map((JSON.parse(localStorage.getItem('nep-films')) || []).map(f => [f[0], f])); for (const r of rijen) if (!r.custom && r.film_id) m.set(Number(r.film_id), [Number(r.film_id), r.rating ?? null, r.watch && !r.rating ? 1 : 0]); localStorage.setItem('nep-films', JSON.stringify([...m.values()])) } catch (e) {}
  }
  const echt = window.fetch.bind(window);
  window.fetch = async (invoer, opt = {}) => {
    const url = typeof invoer === 'string' ? invoer : invoer instanceof URL ? invoer.href : invoer.url, u = new URL(url, location.href), methode = (opt.method || (invoer.method) || 'GET').toUpperCase();
    if ((M.storing || M.offline) && /(supabase\.co|themoviedb\.org)$/.test(u.hostname)) { await slaap(M.offline ? 5 : 300); throw new TypeError('Load failed') }
    if (NV && /tmdb\.org$|themoviedb\.org$/.test(u.hostname)) return echt(invoer, opt);
    if (u.hostname === 'image.tmdb.org') { M.posters++; await slaap(15 + Math.random() * 60); return poster() }
    if (u.hostname === 'api.themoviedb.org') { await slaap(60); const p = Object.fromEntries(u.searchParams); return json(tmdbData(u.pathname.replace(/^\/3/, ''), p)) }
    if (!u.hostname.endsWith('supabase.co')) return echt(invoer, opt);
    const pad = u.pathname;
    if (pad === '/functions/v1/tmdb') {
      if (methode === 'OPTIONS') return new Response('ok');
      const body = JSON.parse(opt.body || '{}'), v = body.verzoeken || [];
      M.tmdbAanroepen++; M.tmdbVerzoeken += v.length;
      await slaap(120 + Math.random() * 250 + v.length * 8);   // server: sessie, cache, soms TMDB
      return json({ antwoorden: v.map(x => ({ status: 200, data: tmdbData(x.pad, x.params || {}), at: Date.now() - 3600e3 })) });
    }
    if (pad.startsWith('/rest/v1/rpc/sync_')) {
      M.syncAanroepen++;
      const rijen = (JSON.parse(opt.body || '{}').rijen) || [];
      await slaap(150 + rijen.length * 0.5);
      if (NV && pad.endsWith('sync_films')) onthoudFilms(rijen);
      const nu = iso();
      return json(rijen.map(r => ({ ...r, user_id: '00000000-0000-4000-8000-000000000001', created_at: r.created_at || nu, updated_at: nu })));
    }
    if (NV && pad.startsWith('/rest/v1/')) {
      const rpc = pad.startsWith('/rest/v1/rpc/'), naam = pad.split('/').pop(), uit = rpc ? NV.rpc(naam, JSON.parse(opt.body || '{}')) : NV.tabel(naam, u.searchParams);
      if (uit !== undefined) { await slaap(NV.traag || 60); return uit?.__fout ? json(uit.__fout, 400) : json(uit) }
    }
    if (pad.startsWith('/rest/v1/rpc/')) return json(null);
    if (pad.startsWith('/rest/v1/account_stand')) {
      const object = String((opt.headers && (opt.headers.Accept || opt.headers.accept)) || (opt.headers && opt.headers.get && opt.headers.get('Accept')) || '').includes('vnd.pgrst.object');
      return json(object ? { gewist_op: null } : [{ gewist_op: null }]);
    }
    if (pad.startsWith('/rest/v1/')) { await slaap(80); return json([]) }
    if (pad.startsWith('/auth/v1/user')) return json({ id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', email: 'test@example.com' });
    if (pad.startsWith('/auth/v1/token')) return json({ access_token: 'nep.nep.nep', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3e8, refresh_token: 'nep', user: { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', email: 'test@example.com' } });
    return json({ fout: 'niet nagebootst: ' + pad }, 404);
  };
})();
