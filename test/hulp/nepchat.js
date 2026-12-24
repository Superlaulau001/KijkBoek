// Een nagebootste chatserver met één groep erin: rijen en regels zoals migratie 39 ze heeft, en de live-seintjes. Eén telefoon praat ermee (die van `ik`),
// alsof alle anderen ook meedoen. vragen telt wat die telefoon vroeg. Geen tests hier: zie chat-drukte.test.js.
const iso = ms => new Date(ms).toISOString();
export const NAMEN = ['femke', 'milan', 'wouter', 'zeynep', 'thijs', 'roos', 'daan', 'sanne', 'youssef', 'lotte', 'bram', 'noor', 'sem', 'fatima', 'jasper', 'evi'];
const fout = soort => ({ data: null, error: { code: 'P0001', message: soort } });

/** soort: 'quiz' of 'groep'. quiz: {id, genre, maandag, open_op, sluit_op} (tijden in ms). klok(): hoe laat het op de server is. sein(m): waar de seintjes heen gaan.
 *  namen: hoe mensen heten, als dat niet gewoon hun gebruikersnaam is. */
export function nepChat({ id, soort = 'quiz', leden = 250, ik = 'anna', naam = null, quiz = null, kanSturen = true, klok = Date.now, sein = () => {}, namen = {} }) {
  let nr = 0, gelezenTot = 0; const berichten = [], vragen = {};
  const mens = n => ({ gebruikersnaam: n, weergavenaam: namen[n] || n[0].toUpperCase() + n.slice(1), goud: false });
  const open = () => soort !== 'quiz' || (klok() >= quiz.open_op && klok() < quiz.sluit_op);
  const stuurSein = (event, v) => sein({ event, payload: { g: id, v } });
  function schrijf(van, uit = {}) {
    const b = { id: crypto.randomUUID(), volgnr: nr += 1 + (nr % 3 === 0), van, tekst: '', film_id: null, kaart: null, op: klok(), weg: false, ...uit };   // de nummers lopen over alle gesprekken: er zitten gaten in
    berichten.push(b); if (van === ik && !berichten.some(o => o.van !== ik && o.volgnr > gelezenTot && o.volgnr < b.volgnr)) gelezenTot = b.volgnr;
    stuurSein('bericht', b.volgnr); return b;
  }
  const wie = b => (b.van ? mens(b.van) : { gebruikersnaam: null, weergavenaam: null });   // zonder naam: van Fillem
  const rij = b => ({ id: b.id, volgnr: b.volgnr, van_mij: b.van === ik, gebruikersnaam: wie(b).gebruikersnaam, weergavenaam: wie(b).weergavenaam, tekst: b.weg ? '' : b.tekst, film_id: b.weg ? null : b.film_id, created_at: iso(b.op), verwijderd: b.weg, verborgen: false, kaart: b.kaart });
  const doe = {
    gesprekken() {
      const l = berichten.at(-1); if (!open()) return [];
      return [{ id, soort, gebruikersnaam: null, weergavenaam: null, kan_sturen: kanSturen, laatste_volgnr: l?.volgnr ?? null, laatste_van_mij: l?.van === ik, laatste_tekst: l ? rij(l).tekst : null, laatste_film_id: l ? rij(l).film_id : null,
        laatste_verwijderd: !!l?.weg, laatste_moment: iso(l?.op ?? quiz?.open_op ?? klok()), ongelezen: berichten.filter(b => b.van !== ik && b.volgnr > gelezenTot && !b.weg).length, gelezen_tot: gelezenTot, ander_gelezen_tot: null, laatste_verborgen: false,
        naam, leden, gezichten: [ik, ...NAMEN].slice(0, Math.min(7, leden)).map(mens), gedempt: false, laatste_van: l ? wie(l).gebruikersnaam : null, laatste_van_naam: l ? wie(l).weergavenaam : null, laatste_kaart: l?.kaart ?? null,
        quiz: quiz && { ...quiz, open_op: iso(quiz.open_op), sluit_op: iso(quiz.sluit_op) } }];
    },
    berichten({ voor_volgnr: voor, na_volgnr: na, aantal = 50 }) {
      if (!open()) return 'niet-gevonden';
      return (na != null ? berichten.filter(b => b.volgnr > na).slice(0, aantal) : berichten.filter(b => voor == null || b.volgnr < voor).slice(-aantal)).map(rij);
    },
    gelezen({ volgnr }) {
      if (!open()) return 'niet-gevonden';
      const tot = Math.min(volgnr, nr); if (tot <= gelezenTot) return false;
      gelezenTot = tot; stuurSein('gelezen', tot); return true;
    },
    stuur({ id: b, tekst, film_id }) {
      if (!open()) return 'niet-gevonden'; if (!kanSturen) return 'kan-niet-sturen';
      const al = berichten.find(x => x.id === b) || schrijf(ik, { id: b, tekst: tekst || '', film_id }); return [{ volgnr: al.volgnr, created_at: iso(al.op) }];
    },
    verwijder_bericht({ id: b }) { const x = berichten.find(y => y.id === b && y.van === ik); if (!x) return false; x.weg = true; stuurSein('verwijderd', x.volgnr); return true },
    vrienden: () => [], mijn_groepen: () => []
  };
  return {
    berichten, vragen, schrijf, gelezenTot: () => gelezenTot, zetKan(v) { kanSturen = v },
    /** Een verzoek van de telefoon. → {data, error}, of undefined als deze server dat niet kent */
    rpc(functie, a = {}) { if (!doe[functie]) return undefined; vragen[functie] = (vragen[functie] || 0) + 1; const uit = doe[functie](a); return typeof uit === 'string' ? fout(uit) : { data: uit, error: null } }
  };
}
