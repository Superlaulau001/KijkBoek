// Een nagebootste server voor het beheer van de filmquiz: quiz_beheer en alles wat daarbij hoort (migratie 40 en 41), en de bak 'kaartjes'. Hij bewaakt
// dezelfde regels als de database, zodat een test valt over wat die ook zou weigeren. Voor de tests (als client van supabase-js) en voor de browserproef
// tools/rooktest/quizbeheer.mjs. De klok is nu(): die zet de test zelf vooruit.
const UUR = 3_600_000, DAG = 24 * UUR, STAPPEN = 15;
const GENRES = ['sciencefiction', 'horror', 'komedie', 'thriller', 'animatie', 'misdaad', 'fantasy', 'drama', 'actie', 'romantiek', 'avontuur', 'oorlog', 'mysterie',
  'muziek', 'western', 'geschiedenis', 'familie', 'documentaire'];
const KLOK = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam', dateStyle: 'short', timeStyle: 'short' });
/** '2027-01-20', '20:00' in Nederland → ms. Expres anders gerekend dan in de app (tijd.js). */
export const ams = (dag, tijd) => ['+01:00', '+02:00'].map(z => Date.parse(`${dag}T${tijd}:00${z}`)).find(ms => KLOK.format(ms) === `${dag} ${tijd}`);
const vandaag = ms => KLOK.format(ms).slice(0, 10), plus = (dag, n) => new Date(Date.parse(dag + 'T12:00:00Z') + n * DAG).toISOString().slice(0, 10);
const iso = ms => (ms == null ? null : new Date(ms).toISOString()), klein = (a, b) => (a < b ? -1 : 1);
const punten = ms => 100 + Math.round(50 * (10000 - Math.min(Math.max(ms, 0), 10000)) / 10000);
const kaal = s => String(s ?? '').replace(/^ +| +$/g, '').replace(/\s+/g, ' '), len = s => [...s].length;
class Fout extends Error { constructor(sleutel) { super(sleutel); this.code = 'P0001' } }
const mis = sleutel => { throw new Fout(sleutel) }, KLAAR = 'Hier zijn je kaartjes. Veel plezier bij de film!', NIEUW = 'Hier zijn je nieuwe kaartjes. Gebruik deze, en niet de vorige.';

/** Eén goede vraag, om mee te beginnen. */
export const voorbeeldVraag = (i, o) => ({
  vraag: `Voorbeeldvraag ${i}?`, antwoorden: ['goed ' + i, 'fout b', 'fout c', 'fout d'], goed: 1, film_id: 101 + i % 6, bron: 'https://voorbeeld.example/' + i,
  niveau: i <= 4 ? 'makkelijk' : i <= 11 ? 'gemiddeld' : 'moeilijk', ...o
});
export const vijftien = () => Array.from({ length: STAPPEN }, (_, i) => voorbeeldVraag(i + 1));

/**
 * → s: {weken, aan, log, bak, stuk, rpc(), client, antwoord()}. stuk = fn(naam van het verzoek, args) → 'voor' (het komt niet aan), 'na' (het antwoord komt
 * niet terug) of niets. wacht = fn(naam) → een belofte: zolang blijft het verzoek onderweg.
 */
export function nepQuizBeheer({ nu = () => Date.now(), beheerder = true, minimum = 5, vertraag = 0 } = {}) {
  let teller = 0; const uuid = soort => `${soort}0000000-0000-4000-8000-${String(++teller).padStart(12, '0')}`;
  const s = { weken: [], aan: true, beheerder, log: [], bak: {}, stuk: null, wacht: null, mails: [] };

  // ---------- opzetten ----------
  /** Een week erbij. o: genre, films, vragen, deelnemers en andere kolommen; ook een andere tijd (start_op: ms). */
  s.week = (maandag, o = {}) => {
    const w = {
      id: uuid('a'), maandag, genre: 'horror', films: [], vragen: [], open_op: ams(plus(maandag, -1), '13:00'), dicht_op: ams(plus(maandag, -1), '23:59'),
      films_op: ams(maandag, '12:00'), start_op: ams(plus(maandag, 2), '20:00'),
      uitslag_op: ams(plus(maandag, 3), '12:00'), sluit_op: ams(plus(maandag, 3), '23:59'),
      versie: 0, kaartjes: true, verstuurd: false, besloten: false, afgezegd_om: null, uitslag: false, spelers: null, deelnemers: [], prijzen: [], ...o
    };
    w.vragen = w.vragen.map((v, i) => ({ nr: i + 1, geschrapt: false, gezien: false, ...v })); s.weken.push(w); s.weken.sort((a, b) => klein(a.maandag, b.maandag)); return w;
  };
  /** Mensen die zich opgaven. Met speel: hoe goed ze zijn (0 tot 1), dan hebben ze ook gespeeld. */
  s.erbij = (w, namen) => namen.forEach(([gebruikersnaam, weergavenaam, goed = null, o = {}], n) => {
    let z = 7 + n * 31; const gooi = () => ((z = (z * 1103515245 + 12345) % 2147483648) / 2147483648);
    const beurt = i => { gooi(); const raak = gooi() < goed - i * .02; return { nr: i + 1, raak, ms: 1500 + Math.floor(gooi() * 6500), weg: false, keuze: true } };
    const antwoorden = goed === null ? [] : Array.from({ length: STAPPEN }, (_, i) => beurt(i));
    if (antwoorden.length) w.vragen.forEach(v => { v.gezien = true });
    (o.weg || []).forEach(nr => Object.assign(antwoorden[nr - 1], { weg: true, raak: false, keuze: false }));
    w.deelnemers.push({ gebruikersnaam, weergavenaam, antwoorden, reden: null, geschorst: !!o.geschorst, plek: null });
  });

  /** Iemand verwijdert zijn account: dan is alles van diegene weg, ook de prijs. */
  s.accountWeg = (w, naam) => { w.deelnemers = w.deelnemers.filter(d => d.gebruikersnaam !== naam); w.prijzen = w.prijzen.filter(p => p.wie !== naam) };

  // ---------- rekenen ----------
  function telling(w, d) {
    const tel = d.antwoorden.filter(a => a.raak && !w.vragen.find(v => v.nr === a.nr)?.geschrapt), som = f => tel.reduce((n, a) => n + f(a), 0);
    return { punten: som(a => punten(a.ms)), goed: tel.length, ms: som(a => a.ms), gespeeld: d.antwoorden.length, weg: d.antwoorden.filter(a => a.weg).length };
  }
  function rang(w) {
    const l = w.deelnemers.map(d => ({ d, ...(w.uitslag && d.plek ? d.uit : telling(w, d)) }));
    const telt = l.filter(x => !x.d.reden && (w.uitslag ? x.d.plek : x.gespeeld && !x.d.geschorst));
    telt.sort(w.uitslag ? (a, b) => a.d.plek - b.d.plek : (a, b) => b.punten - a.punten || b.goed - a.goed || a.ms - b.ms);
    telt.forEach((x, i) => { x.plek = i + 1 }); return l;
  }
  const huidige = w => w.prijzen.find(p => !p.vervallen);
  const naamVan = (w, wie) => w.deelnemers.find(d => d.gebruikersnaam === wie);
  const eruit = (w, p) => { const d = naamVan(w, p.wie); return !!(d ? d.reden || d.geschorst : p.geschorst) };
  const stand = (w, p) => (p.gestuurd_op ? 'gestuurd' : p.vervallen || eruit(w, p) ? 'voorbij' : p.ingevuld_op ? 'ingevuld' : nu() > p.tot ? 'voorbij' : 'invullen');
  /** Wie de kaartjes krijgt als ze worden doorgegeven (intern.quiz_volgende). */
  const volgende = w => rang(w).filter(x => x.plek && x.punten > 0 && !x.d.geschorst && !w.prijzen.some(p => p.wie === x.d.gebruikersnaam))
    .sort((a, b) => a.plek - b.plek)[0] || null;
  /** De winnaar heeft geen account meer, en iemand anders kan de kaartjes nog krijgen (intern.quiz_prijs_vrij). */
  const vrij = w => w.kaartjes && w.uitslag && !w.verstuurd && !huidige(w) && !!volgende(w);
  const zeg = (p, tekst, kaart = null, van_fillem = true, film_id = null) => p.berichten.push({ id: uuid('b'), van_fillem, tekst, kaart, film_id, created_at: iso(nu()) });
  function geefPrijs(w, d, plek) {
    const p = {
      id: uuid('c'), wie: d.gebruikersnaam, toon: d.weergavenaam, plek, tot: ams(plus(vandaag(nu()), 7), '23:59'),
      film_id: null, film2_id: null, bioscoop: null, dag: null, dagdeel: null, ingevuld_op: null, gestuurd_op: null, beelden: [], vervallen: false,
      berichten: [], op: nu(), gesprek: uuid('d')
    };
    const begin = plek === 1 ? 'Gefeliciteerd, je hebt de filmquiz gewonnen! Je krijgt twee kaartjes voor een film die jij kiest.'
      : 'Goed nieuws: de winnaar van de filmquiz kan de prijs niet aannemen. Daarom zijn de twee bioscoopkaartjes voor jou!';
    w.prijzen.unshift(p); s.mails.push(['gewonnen', d.gebruikersnaam]);
    zeg(p, begin + ' Vul het kaartje in, dan regelen wij de rest.', plek === 1 ? 'gewonnen' : 'doorgegeven');
  }
  /** Dertig dagen na de quiz gaan de spelers weg; was de winnaar uitgesloten, dan blijft zijn prijs voorbij. Het kaartje met zijn gesprek gaat 90 dagen na het
   *  versturen weg, als dat nooit gebeurde 90 dagen na de gekozen dag, en als er niets gekozen is 30 dagen na de laatste dag daarvoor (intern.quiz_ruim_op). */
  function ruimOp(w) {
    if (nu() > w.sluit_op + 30 * DAG) {
      for (const p of w.prijzen) { const d = naamVan(w, p.wie); p.geschorst ??= !!d?.geschorst; if (d?.reden && !p.gestuurd_op) p.vervallen = true }
      w.deelnemers = [];
    }
    w.prijzen = w.prijzen.filter(p => (p.gestuurd_op ? nu() <= p.gestuurd_op + 90 * DAG : stand(w, p) === 'ingevuld' ? p.dag >= plus(vandaag(nu()), -90) : nu() <= p.tot + 30 * DAG));
  }
  /** Kan hij zo beginnen? Alle vragen staan er, en er telt er minstens één mee; dat laatste alleen tot de start (intern.quiz_vragen_klaar). */
  const klaar = w => w.vragen.length >= STAPPEN && (nu() >= w.start_op || w.vragen.some(v => !v.geschrapt));
  /** De vijf maandagen na vandaag, als de groep nog open moet gaan en er niets doorheen loopt (intern.quiz_zet_klaar). */
  s.zetKlaar = () => {
    const laatst = g => s.weken.findLast(w => w.genre === g && w.afgezegd_om !== 'overslaan')?.maandag || '';   // het genre dat het langst niet aan de beurt was
    for (let i = 1; i <= 35; i++) {
      const m = plus(vandaag(nu()), i), open = ams(plus(m, -1), '13:00'), sluit = ams(plus(m, 3), '23:59');
      const bezet = w => w.maandag === m || (!w.afgezegd_om && w.open_op < sluit && open < w.sluit_op);
      if (new Date(m + 'T12:00:00Z').getUTCDay() !== 1 || open <= nu() || s.weken.some(bezet)) continue;
      s.week(m, { genre: GENRES.reduce((a, b) => (laatst(b) < laatst(a) ? b : a)) });
    }
  };
  /** Wat de server vanzelf doet als de tijd er is (intern.quiz_bij). */
  s.bij = w => {
    ruimOp(w); if (w.afgezegd_om || w.uitslag) return;
    if (!w.besloten && nu() >= w.dicht_op) {
      const n = w.deelnemers.filter(d => !d.reden).length; w.besloten = true;
      if (!n && !s.aan) { w.afgezegd_om = 'overslaan'; return } if (n < minimum) { w.afgezegd_om = 'te-weinig'; return }
    }
    if (nu() >= w.start_op - UUR && !klaar(w)) { w.afgezegd_om = 'geen-vragen'; return }
    if (nu() < w.uitslag_op) return;
    for (const { d, plek, ...uit } of rang(w)) if (uit.gespeeld) Object.assign(d, { plek: plek ?? null, uit });
    w.vragen.forEach(v => Object.assign(v, perVraag(w, v))); w.uitslag = true; w.spelers = w.deelnemers.filter(d => d.plek).length;
    const eerste = w.kaartjes && w.deelnemers.find(d => d.plek === 1 && d.uit.punten > 0); if (eerste) geefPrijs(w, eerste, 1);
  };
  const perVraag = (w, v) => {
    const l = w.deelnemers.map(d => d.antwoorden.find(a => a.nr === v.nr));
    return { gespeeld: l.filter(a => a?.keuze).length, goed_door: l.filter(a => a?.raak).length };
  };

  // ---------- wat eruit komt ----------
  const laatste = p => p.berichten[p.berichten.length - 1], TIJDEN = ['open_op', 'dicht_op', 'films_op', 'start_op', 'uitslag_op', 'sluit_op'];
  const weekVorm = w => ({
    id: w.id, maandag: w.maandag, genre: w.genre, kaartjes: w.kaartjes, ...Object.fromEntries(TIJDEN.map(k => [k, iso(w[k])])),
    versie: w.versie, films: w.films, vragen: w.vragen.length, bezet: w.deelnemers.filter(d => !d.reden).length, spelers: w.spelers, afgezegd: w.afgezegd_om, uitslag: w.uitslag,
    geteld: w.besloten,
    prijs: huidige(w) ? { stand: stand(w, huidige(w)), wacht: w.prijzen.some(p => laatste(p) && !laatste(p).van_fillem) }
      : vrij(w) ? { stand: 'voorbij', wacht: false } : null
  });
  const prijsVorm = (w, p) => ({
    id: p.id, stand: stand(w, p), plek: p.plek, tot: iso(p.tot), eerste_dag: plus(vandaag(nu()), 3), laatste_dag: plus(vandaag(nu()), 60),
    film_id: p.film_id, film2_id: p.film2_id, bioscoop: p.bioscoop, dag: p.dag, dagdeel: p.dagdeel, ingevuld_op: iso(p.ingevuld_op),
    gestuurd_op: iso(p.gestuurd_op), beelden: p.beelden, genre: w.genre, maandag: w.maandag,
    gebruikersnaam: p.wie, weergavenaam: p.toon ?? null, vervallen: !!p.vervallen, gesprek: p.gesprek, berichten: p.berichten
  });
  const heel = w => {
    s.bij(w);
    const spelers = rang(w).map(({ d, plek, ...uit }) => (
      { gebruikersnaam: d.gebruikersnaam, weergavenaam: d.weergavenaam, ...uit, plek: plek ?? null, uitgesloten: d.reden, geschorst: d.geschorst }
    )).sort((a, b) => (a.plek ?? 1e9) - (b.plek ?? 1e9) || klein(a.gebruikersnaam, b.gebruikersnaam));
    const vragen = w.vragen.map(v => (
      { nr: v.nr, vraag: v.vraag, antwoorden: v.antwoorden, goed: v.goed, film_id: v.film_id ?? null, bron: v.bron ?? null, niveau: v.niveau ?? null,
        gezien: !!v.gezien, geschrapt: v.geschrapt, ...(w.uitslag ? { gespeeld: v.gespeeld, goed_door: v.goed_door } : perVraag(w, v)) }
    ));
    return { week: weekVorm(w), vragen, spelers, prijzen: w.prijzen.map(p => prijsVorm(w, p)) };
  };
  function alles() {
    s.weken.forEach(s.bij); const vanaf = plus(vandaag(nu()), -63);
    return { nu: iso(nu()), aan: s.aan, minimum, films_nodig: 50, max: 250, genres: GENRES,
      weken: s.weken.filter(w => w.maandag > vanaf || w.prijzen.length).map(weekVorm) };
  }

  // ---------- de functies ----------
  const van = id => s.weken.find(w => w.id === id) || mis('niet-gevonden');
  const prijsVan = id => { for (const w of s.weken) { const p = w.prijzen.find(x => x.id === id); if (p) return [w, p] } return mis('niet-gevonden') };
  const botst = (w, open, sluit) => s.weken.some(x => x !== w && (
    (!x.afgezegd_om && ((x.open_op < sluit && open < x.sluit_op) || (x.maandag > w.maandag) !== (x.open_op > open)))
    || (x.maandag > w.maandag && x.open_op <= nu() && x.afgezegd_om !== 'overslaan')));
  function keurVragen(vragen) {
    if (!Array.isArray(vragen) || vragen.length > STAPPEN) mis('ongeldig');
    const nrs = vragen.map((v, i) => v.nr ?? i + 1); if (new Set(nrs).size < nrs.length || nrs.some(n => !(n >= 1 && n <= STAPPEN))) mis('ongeldig');   // elke vraag houdt zijn nummer
    return vragen.map((v, i) => {
      const vraag = kaal(v.vraag), a = (v.antwoorden || []).map(kaal), bron = kaal(v.bron) || null, stuur = /\p{Cc}/u;
      if (len(vraag) < 1 || len(vraag) > 120 || a.length !== 4 || a.some(x => len(x) < 1 || len(x) > 40) || new Set(a.map(x => x.toLowerCase())).size < 4
        || stuur.test(vraag + a.join('')) || !(v.goed >= 1 && v.goed <= 4) || (v.film_id != null && !(v.film_id > 0)) || len(bron || '') > 300
        || ![null, undefined, 'makkelijk', 'gemiddeld', 'moeilijk'].includes(v.niveau)) mis('ongeldig');
      return { nr: nrs[i], vraag, antwoorden: a, goed: v.goed, film_id: v.film_id ?? null, bron, niveau: v.niveau ?? null, geschrapt: false, gezien: false };
    }).sort((a, b) => a.nr - b.nr);
  }
  const F = {
    quiz_beheer: alles, quiz_beheer_week: ({ quiz }) => heel(van(quiz)),
    quiz_zet_aan({ aan }) { s.aan = aan; if (aan) s.zetKlaar(); return alles() },
    quiz_zet({ quiz, genre, films, vragen, kaartjes = null, versie = null }) {
      const w = van(quiz), anders = (genre && genre !== w.genre) || (kaartjes !== null && kaartjes !== w.kaartjes);
      if ((anders && nu() >= w.open_op) || ((films || vragen) && nu() >= w.start_op)) mis('te-laat');
      if (versie !== null && versie !== w.versie) mis('tussendoor');   // een ander toestel bewaarde nog iets nadat dit toestel keek
      if ((genre && !GENRES.includes(genre)) || (films && (new Set(films).size > 8 || films.some(f => !(f > 0))))) mis('ongeldig');
      const nieuw = vragen && keurVragen(vragen); if (vragen && nu() >= w.start_op - UUR && vragen.length < STAPPEN) mis('te-weinig');
      if (genre) w.genre = genre; if (kaartjes !== null) w.kaartjes = kaartjes; if (films) w.films = [...new Set(films)]; if (nieuw) w.vragen = nieuw;
      if (genre || films || vragen || kaartjes !== null) w.versie++;
      return heel(w);
    },
    quiz_schrap({ quiz, nr, aan }) {
      const w = van(quiz); if (nu() < w.start_op) mis('te-vroeg'); if (w.uitslag) mis('te-laat');
      (w.vragen.find(v => v.nr === nr) || mis('niet-gevonden')).geschrapt = aan; return heel(w);
    },
    quiz_sluit_uit({ quiz, naam, reden }) {
      const w = van(quiz), r = reden === null ? null : kaal(reden) || mis('leeg'), d = naamVan(w, naam) || mis('niet-gevonden');
      if (r && len(r) > 200) mis('te-lang');
      const p = huidige(w), wint = p?.wie === naam && !p.gestuurd_op, was = d.reden;   // gaat het om de winnaar, dan leest die het ook in het gesprek
      if (!r && was && w.uitslag && !d.plek && d.antwoorden.length) mis('te-laat'); d.reden = r;
      if (wint && r && !was) zeg(p, 'Je staat niet meer in de uitslag van de filmquiz. Daarom krijg je de kaartjes niet. De reden: ' + r);
      if (wint && !r && was) {
        if (!p.ingevuld_op) p.tot = Math.max(p.tot, ams(plus(vandaag(nu()), 3), '23:59'));
        zeg(p, 'Je staat weer in de uitslag van de filmquiz. De twee bioscoopkaartjes zijn dus toch voor jou.');
      }
      return heel(w);
    },
    quiz_verzet({ quiz, tijden }) {
      const w = van(quiz); if (w.uitslag || w.afgezegd_om === 'te-weinig') mis('te-laat');
      const n = { ...w, ...Object.fromEntries(Object.entries(tijden).map(([k, v]) => [k, Date.parse(v)])) }, was = w.start_op;
      if (n.start_op !== was && n.start_op <= nu()) mis('ongeldig'); if (w.open_op <= nu() && n.open_op > nu()) mis('te-laat');
      if (botst(w, n.open_op, n.sluit_op)) mis('botst');
      const goed = n.open_op < n.dicht_op && n.dicht_op < n.start_op && n.open_op <= n.films_op && n.films_op <= n.start_op;
      if (!goed || !(n.start_op + 240_000 <= n.uitslag_op && n.uitslag_op < n.sluit_op)) mis('ongeldig');
      for (const k of TIJDEN) w[k] = n[k]; w.versie++; if (n.dicht_op > nu()) w.besloten = false;
      if (was <= nu() && n.start_op > nu()) {   // de vragen die iemand al zag, tellen niet meer mee tot er nieuwe staan
        w.vragen.forEach(v => { if (v.gezien) v.geschrapt = true }); w.deelnemers.forEach(d => { d.antwoorden = [] });
      }
      return heel(w);
    },
    quiz_zeg_af({ quiz, af }) {
      const w = van(quiz); if (w.uitslag) mis('te-laat');
      if (af) w.afgezegd_om ||= nu() < w.open_op ? 'overslaan' : 'zelf';
      else if (w.afgezegd_om) {
        if (w.afgezegd_om === 'te-weinig') mis('te-weinig'); if (nu() >= w.start_op) mis('te-laat');
        if (nu() >= w.start_op - UUR && !klaar(w)) mis('geen-vragen'); if (botst(w, w.open_op, w.sluit_op)) mis('botst');
        if (w.afgezegd_om === 'overslaan') w.besloten = false; w.afgezegd_om = null;   // dan wordt er opnieuw geteld
      }
      return heel(w);
    },
    quiz_doorgeven({ quiz }) {
      const w = van(quiz); if (!w.uitslag) mis('te-vroeg'); const p = huidige(w), stil = p && !eruit(w, p);
      if (p?.gestuurd_op) mis('te-laat'); if (stil && (p.ingevuld_op || nu() <= p.tot)) mis('te-vroeg'); if (w.verstuurd) mis('te-laat');
      const nieuw = (w.kaartjes && volgende(w)) || mis('niemand'); if (p) p.vervallen = true;
      if (stil) zeg(p, 'Het invulkaartje is niet op tijd ingevuld. Daarom gaan de kaartjes naar de volgende in de uitslag. Doe gerust nog eens mee met de filmquiz.');
      geefPrijs(w, nieuw.d, nieuw.plek); return heel(w);
    },
    quiz_stuur({ prijs, tekst, beelden }) {
      const [w, p] = prijsVan(prijs), t = (tekst || '').trim(), n = beelden?.length || 0; if (!t && !n) mis('leeg'); if (len(t) > 2000) mis('te-lang');
      const l = laatste(p), zelfde = l?.van_fillem && (!t || l.tekst === t) && (l.kaart === 'kaartjes') === n > 0;
      if (zelfde && (!n || String(p.beelden) === String(beelden))) return heel(w);   // twee keer getikt, of het antwoord kwam niet aan
      if (!n) { zeg(p, t); return heel(w) } if (p.vervallen || (!p.gestuurd_op && eruit(w, p))) mis('te-laat');
      if (n > 4 || beelden.some(b => !b?.startsWith(p.id + '/') || !(b in s.bak))) mis('ongeldig');
      zeg(p, t || (p.beelden.every(b => beelden.includes(b)) ? KLAAR : NIEUW), 'kaartjes');
      Object.assign(p, { beelden, gestuurd_op: nu() }); w.verstuurd = true; s.mails.push(['kaartjes', p.wie]); return heel(w);
    },
    quiz_heropen({ prijs }) {
      const [w, p] = prijsVan(prijs); if (!(p.ingevuld_op || nu() > p.tot) || p.gestuurd_op || p.vervallen) mis('te-laat');
      p.ingevuld_op = null; p.tot = Math.max(p.tot, ams(plus(vandaag(nu()), 3), '23:59')); return heel(w);
    }
  };
  /** De winnaar doet iets: het kaartje invullen, of iets schrijven (ook iemand die hem al kwijt is, en ook alleen een film). */
  s.vulIn = (w, o = {}) => Object.assign(huidige(w), {
    film_id: 101, film2_id: null, bioscoop: 'Tuschinski Amsterdam', dag: plus(vandaag(nu()), 9), dagdeel: 'avond', ingevuld_op: nu(), ...o
  });
  s.schrijf = (w, tekst, p = huidige(w), film = null) => zeg(p, tekst, null, false, film);
  s.huidige = huidige;

  // ---------- als client van supabase-js, en als verzoek van de browser ----------
  const GEEN_NET = 'Failed to fetch';
  /** Eén aanroep → {data, error}. Gooit een fout als het verzoek of het antwoord niet aankomt. */
  function verzoek(naam, args) {
    s.log.push(naam); const gaatMis = s.stuk?.(naam, args); if (gaatMis === 'voor') throw new TypeError(GEEN_NET);
    let uit; try { uit = { data: s.beheerder ? structuredClone(F[naam](args)) : mis('geen-toegang'), error: null } }
    catch (e) { if (!(e instanceof Fout)) throw e; uit = { data: null, error: { code: e.code, message: e.message } } }
    if (gaatMis === 'na') throw new TypeError(GEEN_NET); return uit;
  }
  s.rpc = async (naam, args = {}) => { if (vertraag) await new Promise(r => setTimeout(r, vertraag)); if (s.wacht) await s.wacht(naam); return verzoek(naam, args) };
  /** Een kaartje in de bak. → null, of de fout van Storage. */
  s.zetBeeld = (pad, bytes, body = null) => {
    s.log.push('bak/' + pad.split('.').pop()); const gaatMis = s.stuk?.('bak', { pad }); if (gaatMis === 'voor') throw new TypeError(GEEN_NET);
    if (!s.beheerder) return { statusCode: '403', message: 'new row violates row-level security policy' };
    if (bytes > 10485760) return { statusCode: '413', message: 'The object exceeded the maximum allowed size' };
    if (pad in s.bak) return { statusCode: '409', message: 'The resource already exists' };
    s.bak[pad] = { bytes, body }; if (gaatMis === 'na') throw new TypeError(GEEN_NET); return null;
  };
  const WEG = { statusCode: '404', message: 'Object not found' };
  s.client = { rpc: s.rpc, storage: { from: () => ({
    upload: async (pad, blob) => { if (s.wacht) await s.wacht('bak'); return { data: null, error: s.zetBeeld(pad, blob.size, blob) } },
    download: async pad => (s.bak[pad] ? { data: s.bak[pad].body || new Blob(['x'], { type: 'image/png' }), error: null } : { data: null, error: WEG })
  }) } };
  /** Een verzoek van de browserproef (tools/rooktest/tabbladen-chrome.mjs, op de plek van 'makers'): {status, json}, of null als het niet voor de quiz is.
   *  plaat = {type, body}: hoe een kaartje eruitziet dat de app weer ophaalt. */
  s.antwoord = ({ methode, url, tekst }) => {
    const { pathname } = new URL(url), naam = /\/rest\/v1\/rpc\/(quiz_\w+)$/.exec(pathname)?.[1], pad = /\/object\/kaartjes\/(.+)$/.exec(pathname)?.[1];
    if (naam && !F[naam]) return null; if (!naam && !pad) return null;
    try {
      if (pad && methode === 'GET') return s.bak[pad] ? { status: 200, json: s.plaat } : { status: 404, json: WEG };
      if (pad) { const e = s.zetBeeld(pad, 1); return e ? { status: 400, json: e } : { status: 200, json: { Key: 'kaartjes/' + pad } } }
      const { data, error } = verzoek(naam, tekst ? JSON.parse(tekst) : {});
      return error ? { status: 400, json: { ...error, details: null, hint: null } } : { status: 200, json: data };
    } catch (e) { return { status: 500, json: { message: e.message } } }
  };
  s.ontdek = () => ({ week: null, makers: [], films: [], huizen: [], vertoningen: [] });
  return s;
}
