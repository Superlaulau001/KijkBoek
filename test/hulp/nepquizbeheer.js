// Een nagebootste server voor het beheer van de filmquiz: quiz_beheer en alles wat daarbij hoort (migratie 40 en 41), en de bak 'kaartjes'. Hij bewaakt
// dezelfde regels als de database, zodat een test valt over wat die ook zou weigeren. Voor de tests (als client van supabase-js) en voor de browserproef
// tools/rooktest/quizbeheer.mjs. De klok is nu(): die zet de test zelf vooruit.
const UUR = 3_600_000, DAG = 24 * UUR, STAPPEN = 15, GENRES = ['sciencefiction', 'horror', 'komedie', 'thriller', 'animatie', 'misdaad', 'fantasy', 'drama', 'actie', 'romantiek', 'avontuur', 'oorlog',
  'mysterie', 'muziek', 'western', 'geschiedenis', 'familie', 'documentaire'];
const KLOK = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam', dateStyle: 'short', timeStyle: 'short' });
/** '2027-01-20', '20:00' in Nederland → ms. Expres anders gerekend dan in de app (tijd.js). */
export const ams = (dag, tijd) => ['+01:00', '+02:00'].map(z => Date.parse(`${dag}T${tijd}:00${z}`)).find(ms => KLOK.format(ms) === `${dag} ${tijd}`);
const vandaag = ms => KLOK.format(ms).slice(0, 10), plus = (dag, n) => new Date(Date.parse(dag + 'T12:00:00Z') + n * DAG).toISOString().slice(0, 10), iso = ms => (ms == null ? null : new Date(ms).toISOString());
const punten = ms => 100 + Math.round(50 * (10000 - Math.min(Math.max(ms, 0), 10000)) / 10000), kaal = s => String(s ?? '').replace(/^ +| +$/g, '').replace(/\s+/g, ' '), len = s => [...s].length;
class Fout extends Error { constructor(sleutel) { super(sleutel); this.code = 'P0001' } }
const mis = sleutel => { throw new Fout(sleutel) };

/** Eén goede vraag, om mee te beginnen. */
export const voorbeeldVraag = (i, o) => ({ vraag: `Voorbeeldvraag ${i}?`, antwoorden: ['goed ' + i, 'fout b', 'fout c', 'fout d'], goed: 1, film_id: 101 + i % 6, bron: 'https://voorbeeld.example/' + i, niveau: i <= 4 ? 'makkelijk' : i <= 11 ? 'gemiddeld' : 'moeilijk', ...o });
export const vijftien = () => Array.from({ length: STAPPEN }, (_, i) => voorbeeldVraag(i + 1));

/** → s: {weken, aan, log, bak, stuk, rpc(), client, antwoord()}. stuk = fn(naam van het verzoek) → 'voor' (het komt niet aan), 'na' (het antwoord niet) of niets. */
export function nepQuizBeheer({ nu = () => Date.now(), beheerder = true, minimum = 5, vertraag = 0 } = {}) {
  let teller = 0; const uuid = soort => `${soort}0000000-0000-4000-8000-${String(++teller).padStart(12, '0')}`;
  const s = { weken: [], aan: true, beheerder, log: [], bak: {}, stuk: null, wacht: null, mails: [] };

  // ---------- opzetten ----------
  /** Een week erbij. o: genre, films, vragen, deelnemers en andere kolommen; ook een andere tijd (start_op: ms). */
  s.week = (maandag, o = {}) => {
    const w = { id: uuid('a'), maandag, genre: 'horror', films: [], vragen: [], open_op: ams(plus(maandag, -1), '13:00'), dicht_op: ams(plus(maandag, -1), '23:59'), films_op: ams(maandag, '12:00'), start_op: ams(plus(maandag, 2), '20:00'),
      uitslag_op: ams(plus(maandag, 3), '12:00'), sluit_op: ams(plus(maandag, 3), '23:59'), besloten: false, afgezegd_om: null, uitslag: false, spelers: null, deelnemers: [], prijzen: [], ...o };
    w.vragen = w.vragen.map((v, i) => ({ nr: i + 1, geschrapt: false, ...v })); s.weken.push(w); s.weken.sort((a, b) => (a.maandag < b.maandag ? -1 : 1)); return w;
  };
  /** Mensen die zich opgaven. Met speel: hoe goed ze zijn (0 tot 1), dan hebben ze ook gespeeld. */
  s.erbij = (w, namen) => namen.forEach(([gebruikersnaam, weergavenaam, goed = null, o = {}], n) => {
    let z = 7 + n * 31; const gooi = () => ((z = (z * 1103515245 + 12345) % 2147483648) / 2147483648);
    const antwoorden = goed === null ? [] : Array.from({ length: STAPPEN }, (_, i) => { gooi(); const raak = gooi() < goed - i * .02, snel = 1500 + Math.floor(gooi() * 6500); return { nr: i + 1, raak, ms: snel, weg: false, keuze: true } });
    (o.weg || []).forEach(nr => Object.assign(antwoorden[nr - 1], { weg: true, raak: false, keuze: false }));
    w.deelnemers.push({ gebruikersnaam, weergavenaam, antwoorden, reden: null, geschorst: !!o.geschorst, plek: null });
  });

  // ---------- rekenen ----------
  const telling = (w, d) => { const tel = d.antwoorden.filter(a => a.raak && !w.vragen.find(v => v.nr === a.nr)?.geschrapt); return { punten: tel.reduce((n, a) => n + punten(a.ms), 0), goed: tel.length, ms: tel.reduce((n, a) => n + a.ms, 0), gespeeld: d.antwoorden.length, weg: d.antwoorden.filter(a => a.weg).length } };
  function rang(w) {
    const l = w.deelnemers.map(d => ({ d, ...(w.uitslag && d.plek ? d.uit : telling(w, d)) })), telt = l.filter(x => !x.d.reden && (w.uitslag ? x.d.plek : x.gespeeld && !x.d.geschorst));
    telt.sort(w.uitslag ? (a, b) => a.d.plek - b.d.plek : (a, b) => b.punten - a.punten || b.goed - a.goed || a.ms - b.ms); telt.forEach((x, i) => { x.plek = i + 1 }); return l;
  }
  const huidige = w => w.prijzen.find(p => !p.vervallen), stand = p => (p.gestuurd_op ? 'gestuurd' : p.vervallen ? 'voorbij' : p.ingevuld_op ? 'ingevuld' : nu() > p.tot ? 'voorbij' : 'invullen');
  const zeg = (p, tekst, kaart = null, van_fillem = true) => p.berichten.push({ id: uuid('b'), van_fillem, tekst, kaart, film_id: null, created_at: iso(nu()) });
  function geefPrijs(w, d, plek) {
    const p = { id: uuid('c'), wie: d.gebruikersnaam, plek, tot: ams(plus(vandaag(nu()), 7), '23:59'), film_id: null, film2_id: null, bioscoop: null, dag: null, dagdeel: null, ingevuld_op: null, gestuurd_op: null, beelden: [], vervallen: false, berichten: [], op: nu(), gesprek: uuid('d') };
    w.prijzen.unshift(p); zeg(p, plek === 1 ? 'Gefeliciteerd, je hebt de filmquiz gewonnen! De twee bioscoopkaartjes zijn voor jou. Vul hieronder in naar welke film je wilt.' : 'Goed nieuws: de winnaar van de filmquiz kan de prijs niet aannemen. Daarom zijn de twee bioscoopkaartjes voor jou. Vul hieronder in naar welke film je wilt.', plek === 1 ? 'gewonnen' : 'doorgegeven');
    s.mails.push(['gewonnen', d.gebruikersnaam]);
  }
  /** Wat de server vanzelf doet als de tijd er is (intern.quiz_bij). */
  s.bij = w => {
    if (w.afgezegd_om || w.uitslag) return;
    if (!w.besloten && nu() >= w.dicht_op) {
      const n = w.deelnemers.filter(d => !d.reden).length; w.besloten = true;
      if (!n && !s.aan) { w.afgezegd_om = 'overslaan'; return } if (n < minimum) { w.afgezegd_om = 'te-weinig'; return }
    }
    if (nu() >= w.start_op - UUR && w.vragen.length < STAPPEN) { w.afgezegd_om = 'geen-vragen'; return }
    if (nu() < w.uitslag_op) return;
    const l = rang(w); l.forEach(x => { if (x.gespeeld) Object.assign(x.d, { plek: x.plek ?? null, uit: { punten: x.punten, goed: x.goed, ms: x.ms, gespeeld: x.gespeeld, weg: x.weg } }) });
    w.vragen.forEach(v => Object.assign(v, perVraag(w, v))); w.uitslag = true; w.spelers = w.deelnemers.filter(d => d.plek).length;
    const eerste = w.deelnemers.find(d => d.plek === 1 && d.uit.punten > 0); if (eerste) geefPrijs(w, eerste, 1);
  };
  const perVraag = (w, v) => ({ gespeeld: w.deelnemers.filter(d => d.antwoorden.some(a => a.nr === v.nr && a.keuze)).length, goed_door: w.deelnemers.filter(d => d.antwoorden.some(a => a.nr === v.nr && a.raak)).length });

  // ---------- wat eruit komt ----------
  const weekVorm = w => ({ id: w.id, maandag: w.maandag, genre: w.genre, open_op: iso(w.open_op), dicht_op: iso(w.dicht_op), films_op: iso(w.films_op), start_op: iso(w.start_op), uitslag_op: iso(w.uitslag_op), sluit_op: iso(w.sluit_op),
    films: w.films, vragen: w.vragen.length, bezet: w.deelnemers.filter(d => !d.reden).length, spelers: w.spelers, afgezegd: w.afgezegd_om, uitslag: w.uitslag,
    prijs: huidige(w) ? { stand: stand(huidige(w)), wacht: w.prijzen.some(p => p.berichten.length && !p.berichten[p.berichten.length - 1].van_fillem) } : null });
  const naamVan = (w, wie) => w.deelnemers.find(d => d.gebruikersnaam === wie);
  const prijsVorm = (w, p) => ({ id: p.id, stand: stand(p), plek: p.plek, tot: iso(p.tot), eerste_dag: plus(vandaag(nu()), 3), laatste_dag: plus(vandaag(nu()), 60), film_id: p.film_id, film2_id: p.film2_id, bioscoop: p.bioscoop, dag: p.dag, dagdeel: p.dagdeel,
    ingevuld_op: iso(p.ingevuld_op), gestuurd_op: iso(p.gestuurd_op), beelden: p.beelden, genre: w.genre, maandag: w.maandag, gebruikersnaam: p.wie, weergavenaam: naamVan(w, p.wie)?.weergavenaam ?? null, gesprek: p.gesprek, berichten: p.berichten });
  const heel = w => {
    s.bij(w);
    const spelers = rang(w).map(({ d, punten: pt, goed, ms, gespeeld, weg, plek }) => ({ gebruikersnaam: d.gebruikersnaam, weergavenaam: d.weergavenaam, punten: pt, goed, ms, gespeeld, weg, plek: plek ?? null, uitgesloten: d.reden, geschorst: d.geschorst }))
      .sort((a, b) => (a.plek ?? 1e9) - (b.plek ?? 1e9) || (a.gebruikersnaam < b.gebruikersnaam ? -1 : 1));
    return { week: weekVorm(w), vragen: w.vragen.map(v => ({ nr: v.nr, vraag: v.vraag, antwoorden: v.antwoorden, goed: v.goed, film_id: v.film_id ?? null, bron: v.bron ?? null, niveau: v.niveau ?? null, geschrapt: v.geschrapt, ...(w.uitslag ? { gespeeld: v.gespeeld, goed_door: v.goed_door } : perVraag(w, v)) })),
      spelers, prijzen: w.prijzen.map(p => prijsVorm(w, p)) };
  };
  const alles = () => { s.weken.forEach(s.bij); return { nu: iso(nu()), aan: s.aan, minimum, films_nodig: 50, max: 250, genres: GENRES, weken: s.weken.filter(w => w.maandag > plus(vandaag(nu()), -63)).map(weekVorm) } };

  // ---------- de functies ----------
  const van = id => s.weken.find(w => w.id === id) || mis('niet-gevonden'), prijsVan = id => { for (const w of s.weken) { const p = w.prijzen.find(x => x.id === id); if (p) return [w, p] } return mis('niet-gevonden') };
  const botst = (w, open, sluit) => s.weken.some(x => x !== w && !x.afgezegd_om && x.open_op < sluit && open < x.sluit_op);
  function keurVragen(vragen) {
    if (!Array.isArray(vragen) || vragen.length > STAPPEN) mis('ongeldig');
    return vragen.map((v, i) => {
      const vraag = kaal(v.vraag), a = (v.antwoorden || []).map(kaal), bron = kaal(v.bron) || null, stuur = /\p{Cc}/u;
      if (len(vraag) < 1 || len(vraag) > 120 || a.length !== 4 || a.some(x => len(x) < 1 || len(x) > 40) || new Set(a.map(x => x.toLowerCase())).size < 4 || stuur.test(vraag + a.join('')) || !(v.goed >= 1 && v.goed <= 4)
        || (v.film_id != null && !(v.film_id > 0)) || len(bron || '') > 300 || ![null, undefined, 'makkelijk', 'gemiddeld', 'moeilijk'].includes(v.niveau)) mis('ongeldig');
      return { nr: i + 1, vraag, antwoorden: a, goed: v.goed, film_id: v.film_id ?? null, bron, niveau: v.niveau ?? null, geschrapt: false };
    });
  }
  const F = {
    quiz_beheer: alles, quiz_beheer_week: ({ quiz }) => heel(van(quiz)),
    quiz_zet_aan({ aan }) { s.aan = aan; if (aan) for (let i = 0, m = vandaag(nu()); i < 40; i++, m = plus(m, 1)) { if (i && new Date(m + 'T12:00:00Z').getUTCDay() === 1 && s.weken.every(w => w.maandag !== m) && ams(plus(m, -1), '13:00') > nu() && m <= plus(vandaag(nu()), 35)) s.week(m, { genre: GENRES[s.weken.length % 18] }) } return alles() },
    quiz_zet({ quiz, genre, films, vragen }) {
      const w = van(quiz); if ((genre && genre !== w.genre && nu() >= w.open_op) || ((films || vragen) && nu() >= w.start_op)) mis('te-laat');
      if ((genre && !GENRES.includes(genre)) || (films && (new Set(films).size > 8 || films.some(f => !(f > 0))))) mis('ongeldig');
      const nieuw = vragen && keurVragen(vragen); if (vragen && nu() >= w.start_op - UUR && vragen.length < STAPPEN) mis('te-weinig');
      if (genre) w.genre = genre; if (films) w.films = [...new Set(films)]; if (nieuw) w.vragen = nieuw; return heel(w);
    },
    quiz_schrap({ quiz, nr, aan }) { const w = van(quiz); if (nu() < w.start_op) mis('te-vroeg'); if (w.uitslag) mis('te-laat'); (w.vragen.find(v => v.nr === nr) || mis('niet-gevonden')).geschrapt = aan; return heel(w) },
    quiz_sluit_uit({ quiz, naam, reden }) {
      const w = van(quiz), d = naamVan(w, naam) || mis('niet-gevonden'), r = kaal(reden) || null; if (r && len(r) > 200) mis('te-lang');
      if (!r && d.reden && w.uitslag && !d.plek) mis('te-laat'); d.reden = r; return heel(w);
    },
    quiz_verzet({ quiz, tijden }) {
      const w = van(quiz); if (w.uitslag || w.afgezegd_om === 'te-weinig') mis('te-laat');
      const n = { ...w, ...Object.fromEntries(Object.entries(tijden).map(([k, v]) => [k, Date.parse(v)])) }, was = w.start_op;
      if (n.start_op !== was && n.start_op <= nu()) mis('ongeldig'); if (w.open_op <= nu() && n.open_op > nu()) mis('te-laat'); if (botst(w, n.open_op, n.sluit_op)) mis('botst');
      if (!(n.open_op < n.dicht_op && n.dicht_op < n.start_op && n.open_op <= n.films_op && n.films_op <= n.start_op && n.start_op + 240_000 <= n.uitslag_op && n.uitslag_op < n.sluit_op)) mis('ongeldig');
      for (const k of ['open_op', 'dicht_op', 'films_op', 'start_op', 'uitslag_op', 'sluit_op']) w[k] = n[k]; if (n.dicht_op > nu()) w.besloten = false;
      if (was <= nu() && n.start_op > nu()) w.deelnemers.forEach(d => { d.antwoorden = [] }); return heel(w);
    },
    quiz_zeg_af({ quiz, af }) {
      const w = van(quiz); if (w.uitslag) mis('te-laat');
      if (af) w.afgezegd_om ||= nu() < w.open_op ? 'overslaan' : 'zelf';
      else if (w.afgezegd_om) { if (w.afgezegd_om === 'te-weinig') mis('te-weinig'); if (nu() >= w.start_op) mis('te-laat'); if (nu() >= w.start_op - UUR && w.vragen.length < STAPPEN) mis('geen-vragen'); if (botst(w, w.open_op, w.sluit_op)) mis('botst'); w.afgezegd_om = null }
      return heel(w);
    },
    quiz_doorgeven({ quiz }) {
      const w = van(quiz); if (!w.uitslag) mis('te-vroeg'); const p = huidige(w), d = p && naamVan(w, p.wie), stil = d && !d.reden && !d.geschorst;
      if (p?.gestuurd_op) mis('te-laat'); if (stil && (p.ingevuld_op || nu() <= p.tot)) mis('te-vroeg');
      const volgende = rang(w).filter(x => x.plek && x.punten > 0 && !x.d.geschorst && !w.prijzen.some(y => y.wie === x.d.gebruikersnaam)).sort((a, b) => a.plek - b.plek)[0] || mis('niemand');
      if (p) { p.vervallen = true; if (stil) zeg(p, 'We hebben niets van je gehoord. Daarom gaan de kaartjes naar de volgende in de uitslag. Doe gerust nog eens mee met de filmquiz.') } geefPrijs(w, volgende.d, volgende.plek); return heel(w);
    },
    quiz_stuur({ prijs, tekst, beelden }) {
      const [w, p] = prijsVan(prijs), t = (tekst || '').trim(), n = beelden?.length || 0; if (!t && !n) mis('leeg'); if (len(t) > 2000) mis('te-lang'); if (!n) { zeg(p, t); return heel(w) }
      if (p.vervallen) mis('te-laat'); if (n > 4 || beelden.some(b => !b?.startsWith(p.id + '/') || !(b in s.bak))) mis('ongeldig'); p.beelden = beelden; p.gestuurd_op = nu(); zeg(p, t || 'Hier zijn je kaartjes. Veel plezier bij de film!', 'kaartjes'); s.mails.push(['kaartjes', p.wie]); return heel(w);
    },
    quiz_heropen({ prijs }) { const [w, p] = prijsVan(prijs); if (!p.ingevuld_op || p.gestuurd_op || p.vervallen) mis('te-laat'); p.ingevuld_op = null; p.tot = Math.max(p.tot, ams(plus(vandaag(nu()), 3), '23:59')); return heel(w) }
  };
  /** De winnaar doet iets: het kaartje invullen, of iets schrijven. */
  s.vulIn = (w, o = {}) => Object.assign(huidige(w), { film_id: 101, film2_id: null, bioscoop: 'Tuschinski Amsterdam', dag: plus(vandaag(nu()), 9), dagdeel: 'avond', ingevuld_op: nu(), ...o });
  s.schrijf = (w, tekst) => zeg(huidige(w), tekst, null, false);
  s.huidige = huidige;

  // ---------- als client van supabase-js, en als verzoek van de browser ----------
  s.rpc = async (naam, args = {}) => {
    s.log.push(naam); const gaatMis = s.stuk?.(naam, args); if (vertraag) await new Promise(r => setTimeout(r, vertraag)); if (s.wacht) await s.wacht(naam);
    if (gaatMis === 'voor') throw new TypeError('Failed to fetch');
    let uit; try { uit = { data: s.beheerder ? structuredClone(F[naam](args)) : mis('geen-toegang'), error: null } } catch (e) { if (!(e instanceof Fout)) throw e; uit = { data: null, error: { code: e.code, message: e.message } } }
    if (gaatMis === 'na') throw new TypeError('Failed to fetch');
    return uit;
  };
  s.zetBeeld = (pad, bytes, body = null) => {
    s.log.push('bak/' + pad.split('.').pop()); if (s.stuk?.('bak', { pad })) throw new TypeError('Failed to fetch');
    if (!s.beheerder) return { statusCode: '403', message: 'new row violates row-level security policy' };
    if (bytes > 10485760) return { statusCode: '413', message: 'The object exceeded the maximum allowed size' };
    if (pad in s.bak) return { statusCode: '409', message: 'The resource already exists' };
    s.bak[pad] = { bytes, body }; return null;
  };
  s.client = { rpc: s.rpc, storage: { from: () => ({
    upload: async (pad, blob) => ({ data: null, error: s.zetBeeld(pad, blob.size, blob) }),
    download: async pad => (s.bak[pad] ? { data: s.bak[pad].body || new Blob(['x'], { type: 'image/png' }), error: null } : { data: null, error: { statusCode: '404', message: 'Object not found' } })
  }) } };
  return s;
}
