// Nagebootste server voor Vrienden (fase 2): de functies vrienden, activiteit, gesprekken enz., met de verzonnen mensen uit
// docs/ontwerp/demo.json. Hoort vóór nepserver.js te laden; `probeer.mjs --echt[=stand]` zet eerst window.__nep = {demo, stand}.
// stand: '' | geen-profiel | geen-vrienden | geschorst | beheerder. De rijen hebben precies de velden die core/gedeeld verwacht.
// Hulpjes voor stappen: __nep.bericht(gebruikersnaam, tekst) = er komt een bericht binnen; __nep.db = alles wat er staat.
(() => {
  const N = window.__nep; if (!N) return;
  const D = N.demo, UUR = 3600e3, start = Date.now(), iso = ms => new Date(ms).toISOString().replace('Z', '000+00:00');
  const wie = p => ({ gebruikersnaam: p.gebruikersnaam.replace(/\W/g, '_'), weergavenaam: p.naam });
  /** Wie zijn films uit een andere app overzette (migratie 37): die zit in elke groep op een gouden stoel. */
  const GOUD = ['Daan', 'Lotte', 'Milan', 'Wout'], goud = p => GOUD.includes(p.weergavenaam);
  const opNaam = new Map([...D.mensen, D.verzoek].map(p => [p.naam, wie(p)])), film = k => D.films[k].id;
  const uuid = n => '00000000-0000-4000-9000-' + String(n).padStart(12, '0');
  const hash = s => { let x = 7; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x };
  // Relaties: de vrienden van het voorbeeld, een verzoek van Isa, een verstuurd verzoek aan Omar; Wout is privé, Vera heeft een open profiel.
  const leegStand = N.stand === 'geen-vrienden';
  const relaties = leegStand ? [] : [...D.mensen.filter(p => p.vriend).map(p => ({ ...wie(p), status: 'vrienden', sinds: iso(Date.parse(p.sinds)) })),
    { ...opNaam.get('Isa'), status: 'binnen', sinds: null }, { ...opNaam.get('Omar'), status: 'verstuurd', sinds: null }];
  const rel = naam => relaties.find(r => r.gebruikersnaam === naam);
  const geblokkeerd = [], gelezen = {}, vriend = naam => rel(naam)?.status === 'vrienden';
  const ik = N.stand === 'geen-profiel' ? null : { gebruikersnaam: 'jij_kijkt', weergavenaam: 'Jij', bio: '', openbaar: true, code: 'ABCDEFGH', reviews_gevraagd: true, naam_gewijzigd_op: null, created_at: iso(start - 90 * 24 * UUR) };

  const doen = D.doen.map((a, i) => ({ a, i, p: opNaam.get(a.wie), ms: start - a.uur * UUR }));
  const activiteit = (van = vriend) => doen.filter(x => van(x.p.gebruikersnaam)).map(({ a, i, p, ms }) => ({
    soort: a.soort === 'gezien' ? 'kijkbeurt' : a.soort === 'wilZien' ? 'kijklijst' : 'lijst', id: uuid(1000 + i), ...p, moment: iso(ms), film_key: a.film ? 'm' + film(a.film) : null, film_id: a.film ? film(a.film) : null,
    custom: false, t: null, r: a.r ?? null, d: a.soort === 'gezien' ? iso(ms).slice(0, 10) : null, rev: a.soort === 'gezien' ? a.nl || null : null,
    lijst_naam: a.soort === 'lijst' ? a.nl : null, lijst_aantal: a.films ? a.films.length : null, lijst_items: a.films ? a.films.slice(0, 4).map(k => ({ id: film(k) })) : null
  }));
  /** De films van iemand: een deel van de jouwe (bewaard door nepserver.js bij de sync), wat vaste films en wat hij deed. */
  function filmsVan(naam) {
    const uit = new Map(), zet = (id, rating, ms, rev, watch = false) => uit.set(id, { key: 'm' + id, film_id: id, custom: false, t: null, rating, fav: null, watch, watch_at: watch ? ms : null,
      kijkbeurten: watch ? [] : [{ d: iso(ms).slice(0, 10), r: rating, at: ms, rev: rev || null, id: uuid(hash(naam + id) % 1e9) }] });
    let mijn = []; try { mijn = JSON.parse(localStorage.getItem('nep-films')) || [] } catch (e) {}
    for (const [id, r, kijk] of mijn) { const z = hash(naam + ':' + id) % 100, ms = start - (z + 20) * 24 * UUR; if (kijk ? z < 50 : false) zet(id, null, ms, '', true); else if (!kijk && z < 40) zet(id, Math.max(10, Math.min(100, (r || 70) + [-44, -30, -14, -6, 0, 0, 2, 6, 14, 26][z % 10])), ms) }
    for (const id of D.samenFilms) { const z = hash(naam + ':' + id) % 100; if (!uit.has(id) && z < 60) zet(id, 60 + (z % 20) * 2, start - (z + 40) * 24 * UUR) }
    for (const { a, p, ms } of doen) if (p.gebruikersnaam === naam && a.film) zet(film(a.film), a.r ?? null, ms, a.nl, a.soort === 'wilZien');
    return [...uit.values()].sort((x, y) => (x.key < y.key ? -1 : 1));
  }

  // ---------- gesprekken met één vriend (groepen: onderaan) ----------
  const db = N.db = { gesprekken: [], relaties, geblokkeerd };
  let volgnr = 0;
  if (!leegStand) for (const g of [...D.gesprekken].reverse()) if (g.met) {
    const p = opNaam.get(g.met), b = g.b.filter(x => !x.stem).map((x, i, l) => ({ id: uuid(5000 + volgnr), volgnr: ++volgnr, mij: x.van === 'ik', tekst: x.nl || null, film_id: x.film ? film(x.film) : null, ms: start - g.uur * UUR - (l.length - 1 - i) * 3 * 60e3 }));
    db.gesprekken.push({ id: uuid(100 + db.gesprekken.length), p, b, kan: true }); gelezen[p.gebruikersnaam] = b.length - (g.nieuw || 0) > 0 ? b[b.length - 1 - (g.nieuw || 0)].volgnr : 0;
  }
  const berichtRij = (g, b) => ({ id: b.id, volgnr: b.volgnr, van_mij: b.mij, ...(b.mij ? IK : b.p || g.p), tekst: b.weg ? null : b.tekst, film_id: b.weg ? null : b.film_id, created_at: iso(b.ms), verwijderd: !!b.weg, verborgen: false });
  // Groepen: leden met een rol; b = berichten met p = wie het stuurde. Alleen met de vlag groepen (niet bij zonder-groepen).
  const IK = { gebruikersnaam: ik?.gebruikersnaam, weergavenaam: 'Jij' }, isIk = p => p.gebruikersnaam === IK.gebruikersnaam;
  if (!leegStand && N.vlaggen.some(v => v.naam === 'groepen')) for (const x of D.groepen) {
    const c = D.gesprekken.find(y => y.groep === x.id), b = c.b.filter(y => !y.stem).map((y, i, l) => ({ id: uuid(7000 + volgnr), volgnr: ++volgnr, mij: y.van === 'ik', p: y.van === 'ik' ? IK : opNaam.get(y.van), tekst: y.nl || null, film_id: y.film ? film(y.film) : null, ms: start - c.uur * UUR - (l.length - 1 - i) * 3 * 60e3 }));
    db.gesprekken.push({ id: uuid(200 + db.gesprekken.length), naam: x.naam.nl, leden: x.leden.map((n, i) => ({ ...(n === 'jij' ? IK : opNaam.get(n)), rol: n === 'jij' ? 'beheerder' : i ? 'lid' : 'beheerder' })), b, gezien: b.length - c.nieuw > 0 ? b[b.length - 1 - c.nieuw].volgnr : 0, gemaakt: start });
  }
  const laatste = g => g.b[g.b.length - 1], opId = id => db.gesprekken.find(g => g.id === id);
  const gesprekRij = g => { const l = laatste(g), tot = gelezen[g.p.gebruikersnaam] || 0; return { id: g.id, soort: 'twee', gebruikersnaam: g.p.gebruikersnaam, weergavenaam: g.p.weergavenaam, kan_sturen: g.kan && vriend(g.p.gebruikersnaam),
    ongelezen: g.b.filter(b => !b.mij && b.volgnr > tot).length, gelezen_tot: tot, ander_gelezen_tot: g.ander ?? l.volgnr, laatste_volgnr: l.volgnr, laatste_van_mij: l.mij, laatste_tekst: l.weg ? null : l.tekst, laatste_film_id: l.weg ? null : l.film_id, laatste_verwijderd: !!l.weg, laatste_verborgen: false, laatste_moment: iso(l.ms) } };
  const groepRij = g => { const l = laatste(g); return { id: g.id, soort: 'groep', gebruikersnaam: null, weergavenaam: null, kan_sturen: N.stand !== 'geschorst', ongelezen: g.b.filter(b => !b.mij && b.volgnr > g.gezien).length, gelezen_tot: g.gezien, ander_gelezen_tot: null,
    laatste_volgnr: l?.volgnr ?? null, laatste_van_mij: l ? l.mij : null, laatste_tekst: l?.weg ? null : l?.tekst ?? null, laatste_film_id: l?.weg ? null : l?.film_id ?? null, laatste_verwijderd: !!l?.weg, laatste_verborgen: false, laatste_moment: iso(l?.ms ?? g.gemaakt),
    naam: g.naam, leden: g.leden.length, gezichten: [...g.leden.filter(isIk), ...g.leden.filter(p => !isIk(p))].slice(0, 7).map(p => ({ gebruikersnaam: p.gebruikersnaam, weergavenaam: p.weergavenaam, goud: goud(p) })), gedempt: !!g.gedempt, laatste_van: l ? (l.mij ? IK : l.p).gebruikersnaam : null, laatste_van_naam: l ? (l.mij ? IK : l.p).weergavenaam : null } };
  function gesprekMet(naam) { let g = db.gesprekken.find(x => x.p?.gebruikersnaam === naam); if (!g) db.gesprekken.push(g = { id: uuid(100 + db.gesprekken.length), p: rel(naam), b: [], kan: true, ander: 0 }); return g }
  N.groepBericht = (groep, naam, tekst) => { const g = db.gesprekken.find(x => x.naam === groep); g.b.push({ id: uuid(5000 + volgnr), volgnr: ++volgnr, mij: false, p: ander(naam), tekst, film_id: null, ms: Date.now() }); return { soort: 'bericht', gesprek: g.id, volgnr } };
  N.bericht = (naam, tekst) => { const g = gesprekMet(naam); g.b.push({ id: uuid(5000 + volgnr), volgnr: ++volgnr, mij: false, tekst, film_id: null, ms: Date.now() }); return { soort: 'bericht', gesprek: g.id, volgnr } };

  const fout = message => ({ __fout: { code: 'P0001', message } });
  const weg = naam => { const i = relaties.findIndex(r => r.gebruikersnaam === naam); if (i >= 0) relaties.splice(i, 1) };
  const ander = naam => [...opNaam.values()].find(p => p.gebruikersnaam === naam);
  const F = {
    ontdek: () => N.ontdek,   // alleen met --echt=ontdek (nepontdek.mjs)
    vrienden: () => relaties,
    zoek_profiel: ({ tekst }) => [...opNaam.values()].filter(p => p.gebruikersnaam.startsWith(tekst.toLowerCase()) && !geblokkeerd.some(b => b.gebruikersnaam === p.gebruikersnaam)),
    vraag_vriend({ naam, code }) { const p = naam ? ander(naam) : ander('vera_kijkt'); if (N.stand === 'geschorst') return fout('geschorst'); if (!p) return fout('niet-gevonden'); const r = rel(p.gebruikersnaam); if (r) r.status = 'vrienden'; else relaties.push({ ...p, status: 'verstuurd', sinds: null }); return [{ ...p, status: rel(p.gebruikersnaam).status, code }] },
    accepteer_vriend({ naam }) { const r = rel(naam); if (!r) return fout('geen-verzoek'); r.status = 'vrienden'; r.sinds = iso(Date.now()); return null },
    verwijder_vriend({ naam }) { weg(naam); return true },
    blokkeer({ naam }) { geblokkeerd.push(ander(naam)); weg(naam); return null },
    deblokkeer({ naam }) { const i = geblokkeerd.findIndex(b => b.gebruikersnaam === naam); if (i >= 0) geblokkeerd.splice(i, 1); return null },
    geblokkeerden: () => geblokkeerd,
    profiel_van({ naam }) {
      if (naam === ik?.gebruikersnaam) return [{ ...ik, relatie: 'jezelf', films_zichtbaar: true, kijklijst_zichtbaar: true }];
      const p = ander(naam); if (!p || geblokkeerd.some(b => b.gebruikersnaam === naam)) return [];
      const v = vriend(naam), prive = p.weergavenaam === 'Wout';
      return [{ ...p, bio: ['Milan', 'Vera'].includes(p.weergavenaam) ? 'Kijkt het liefst op de eerste rij.' : '', openbaar: !prive, relatie: rel(naam)?.status || 'geen', films_zichtbaar: v || !prive, kijklijst_zichtbaar: v }];
    },
    films_van: ({ naam, na }) => filmsVan(naam).filter(f => !na || f.key > na).slice(0, 1000),
    lijsten_van: ({ naam }) => doen.filter(x => x.a.films && x.p.gebruikersnaam === naam).map(x => ({ id: uuid(1000 + x.i), name: x.a.nl, items: x.a.films.map(k => ({ id: film(k), at: x.ms })), at: x.ms, upd: x.ms, volg: x.a.volg || null })),
    activiteit({ voor_id, aantal }) { const l = activiteit(), i = voor_id ? l.findIndex(a => a.id === voor_id) + 1 : 0; return l.slice(i, i + (N.per || aantal)) },
    reviews_van_film: ({ film_key, vrienden }) => (vrienden ? activiteit().filter(a => a.film_key === film_key && a.rev).map(a => ({ id: a.id, gebruikersnaam: a.gebruikersnaam, weergavenaam: a.weergavenaam, r: a.r, rev: a.rev, d: a.d, created_at: a.moment })) : []),
    gesprekken: () => db.gesprekken.filter(g => g.naam || g.b.length).map(g => (g.naam ? groepRij(g) : gesprekRij(g))).sort((a, b) => (a.laatste_moment < b.laatste_moment ? 1 : -1)),
    berichten({ gesprek, voor_volgnr, na_volgnr, aantal }) { const g = opId(gesprek), n = N.per || aantal; if (!g) return fout('niet-gevonden'); const l = g.b.filter(b => (voor_volgnr == null || b.volgnr < voor_volgnr) && (na_volgnr == null || b.volgnr > na_volgnr)); return (na_volgnr != null ? l.slice(0, n) : l.slice(-n)).map(b => berichtRij(g, b)) },
    open_gesprek: ({ naam }) => (vriend(naam) ? gesprekMet(naam).id : fout('geen-vriend')),
    stuur({ id, gesprek, tekst, film_id }) { const g = opId(gesprek); if (N.stand === 'geschorst' || (g.p && !vriend(g.p.gebruikersnaam))) return fout('kan-niet-sturen'); if (!g.b.some(b => b.id === id)) { g.ander = g.ander ?? laatste(g)?.volgnr ?? 0; g.b.push({ id, volgnr: ++volgnr, mij: true, tekst, film_id, ms: Date.now() }) } const b = g.b.find(x => x.id === id); return [{ volgnr: b.volgnr, created_at: iso(b.ms) }] },
    gelezen({ gesprek, volgnr: v }) { const gr = opId(gesprek); if (gr.naam) { gr.gezien = Math.max(gr.gezien, v); return true } const n = opId(gesprek).p.gebruikersnaam; gelezen[n] = Math.max(gelezen[n] || 0, v); return true },
    verwijder_bericht({ id }) { for (const g of db.gesprekken) for (const b of g.b) if (b.id === id) b.weg = true; return true },
    ben_ik_geschorst: () => N.stand === 'geschorst', ben_ik_beheerder: () => N.stand === 'beheerder', meld: () => true, mijn_meldingen: () => [], verborgen_tmdb_reviews: () => [],
    open_meldingen: () => [{ soort: 'review', doel: uuid(1), film_id: 550, gebruikersnaam: 'milan_kijkt', aantal: 2, redenen: ['haat', 'spam'], toelichtingen: ['Verklapt het einde.'], eerste: iso(start - 5 * UUR), verborgen: false, geschorst: false, inhoud: 'De held gaat dood.', gemeld: 'De held gaat dood.' },
      { soort: 'profiel', doel: 'wout', film_id: null, gebruikersnaam: 'wout', aantal: 1, redenen: ['anders'], toelichtingen: [], eerste: iso(start - 30 * UUR), verborgen: true, geschorst: false, inhoud: 'Nieuwe tekst', gemeld: 'Oude tekst' }],
    moderatie_overzicht: () => [{ soort: 'schorsing', doel: 'spam_account', gebruikersnaam: 'spam_account', sinds: iso(start - 90 * UUR), reden: 'spam', inhoud: null, film_id: null }]
  };
  const mens = p => (isIk(p) ? 'jezelf' : rel(p.gebruikersnaam)?.status || null), zicht = p => isIk(p) || vriend(p.gebruikersnaam) || p.weergavenaam !== 'Wout';
  const doeIn = (g, wat) => { const x = opId(g); if (!x?.naam) return fout('niet-gevonden'); return N.stand === 'geschorst' ? fout('geschorst') : wat(x) };
  if (N.vlaggen.some(v => v.naam === 'groepen')) Object.assign(F, {
    mijn_groepen: () => db.gesprekken.filter(g => g.naam).map(g => ({ id: g.id, naam: g.naam, rol: 'lid', gedempt: !!g.gedempt, zelf_gemaakt: false, lid_sinds: iso(g.gemaakt) })),
    groep_leden: ({ gesprek }) => { const g = opId(gesprek); return g ? g.leden.map(p => ({ ...p, relatie: mens(p), films_zichtbaar: zicht(p), goud: goud(p) })) : fout('niet-gevonden') },
    groep_zaal: ({ gesprek }) => { const l = opId(gesprek).leden, al = new Set(); return activiteit(n => l.some(p => p.gebruikersnaam === n && zicht(p))).filter(a => a.soort === 'kijkbeurt' && !al.has(a.gebruikersnaam) && al.add(a.gebruikersnaam)) },
    groep_activiteit({ gesprek, voor_id, aantal }) { const g = opId(gesprek).leden, l = activiteit(n => g.some(p => p.gebruikersnaam === n && zicht(p))).filter(a => a.soort !== 'kijklijst' || vriend(a.gebruikersnaam)), i = voor_id ? l.findIndex(a => a.id === voor_id) + 1 : 0; return l.slice(i, i + (N.per || aantal)) },
    maak_groep({ id, naam, leden }) { if (N.stand === 'geschorst') return fout('geschorst'); if (!leden.every(vriend)) return fout('geen-vriend'); if (!opId(id)) db.gesprekken.push({ id, naam, leden: [{ ...IK, rol: 'beheerder' }, ...leden.map(n => ({ ...ander(n), rol: 'lid' }))], b: [], gezien: 0, gemaakt: Date.now() }); return id },
    voeg_toe: ({ gesprek, namen }) => doeIn(gesprek, g => { if (namen.includes('tess_kijkt')) return fout('niet-samen'); g.leden.push(...namen.map(n => ({ ...ander(n), rol: 'lid' }))); return namen.length }),
    hernoem_groep: ({ gesprek, naam }) => doeIn(gesprek, g => { g.naam = naam; return true }),
    demp: ({ gesprek, aan }) => { opId(gesprek).gedempt = aan; return true },
    verlaat_groep: ({ gesprek }) => { db.gesprekken.splice(db.gesprekken.findIndex(g => g.id === gesprek), 1); return true }
  });
  /** Het antwoord op /rest/v1/rpc/<naam>, of undefined als deze functie hier niet bestaat. */
  N.rpc = (naam, args) => (F[naam] ? F[naam](args) : undefined);
  /** Het antwoord op /rest/v1/<tabel>, of undefined. filter: naam=eq.… (de sync vraagt zo alleen de rij 'teruggezet', en die is er niet). */
  N.tabel = (naam, filter) => {
    const een = (filter?.get('naam') || '').replace(/^eq\./, '');
    return naam === 'profielen' ? (ik ? [ik] : []) : naam === 'app_vlaggen' ? N.vlaggen.filter(v => !een || v.naam === een) : undefined;
  };
  // Live gaat over een websocket: die blijft hier gesloten, er gaat niets naar buiten.
  const Echt = window.WebSocket;
  window.WebSocket = function (url, ...r) { return new URL(url, location.href).hostname.endsWith('supabase.co') ? Object.assign(new EventTarget(), { readyState: 0, send() {}, close() {}, url }) : new Echt(url, ...r) };
  Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
})();
