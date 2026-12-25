// De mails over de filmquiz (docs/ontwerp/quiz/techniek.md, 'Mail, plaatjes en opruimen'). Wanneer er een komt en voor wie, beslist de database
// (intern.quiz_mails, migratie 38 tot en met 41). Hier staat alleen wat erin staat; versturen doet mail.js.
//
// - Nooit wat iemand invulde of schreef, en nooit wie er won. Dat staat in de app, waar de server kijkt wie het mag zien. De dag die de winnaar koos
//   ('dag' in quiz_mail_claim) hoort daar ook bij, en staat dus in geen enkele mail.
// - Geen link: een mail over een prijs met een link erin lijkt op oplichting. Wel waar je in de app moet zijn, en tot wanneer iets kan.
// - 'gewonnen' gaat ook naar wie de kaartjes krijgt omdat de winnaar niet reageerde: er staat dus nergens dat je de quiz won. En 'herinnering' kan
//   ook komen als het kaartje opnieuw is opengezet: er staat dus nergens dat je nog niets invulde.

const DAGEN = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
// Alleen voor de getallen, met de zomertijd erbij. De woorden staan hierboven: of een server Nederlands kent, weet je niet.
const KLOK = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
  hour: '2-digit', minute: '2-digit' });
/** Een moment in Nederland → ['donderdag 21 januari', '23:59'] */
function inNederland(moment) {
  const d = Object.fromEntries(KLOK.formatToParts(new Date(moment)).map(x => [x.type, x.value]));
  return [`${DAGEN[new Date(Date.UTC(d.year, d.month - 1, d.day)).getUTCDay()]} ${Number(d.day)} ${MAANDEN[d.month - 1]}`, `${d.hour}:${d.minute}`];
}
const voluit = moment => inNederland(moment).join(' om ');

/** Het genre zoals je het in een zin zegt: 'de filmquiz over horrorfilms'. Dezelfde lijst als intern.quiz_genres (migratie 38). */
const GENRE = {
  sciencefiction: 'sciencefictionfilms', horror: 'horrorfilms', komedie: 'komedies', thriller: 'thrillers', animatie: 'animatiefilms',
  misdaad: 'misdaadfilms', fantasy: 'fantasyfilms', drama: 'dramafilms', actie: 'actiefilms', romantiek: 'romantische films', avontuur: 'avonturenfilms',
  oorlog: 'oorlogsfilms', mysterie: 'mysteriefilms', muziek: 'muziekfilms', western: 'westerns', geschiedenis: 'historische films',
  familie: 'familiefilms', documentaire: 'documentaires'
};

// Per soort het onderwerp, en dan per alinea de zinnen (een lege zin valt weg). m komt uit maakQuizMail: {app, quiz, dag, films, start, uurEerder, aantal, tot}
const BEHEER = 'in de app: Instellingen → Filmquiz';   // de kop boven het blok (features/quizbeheer)
const BEHEERDER = {
  films: m => ['kies de films voor de filmquiz',
    [`Er staan nog geen vijf films bij ${m.quiz}.`],
    [`Kies er vijf tot acht ${BEHEER}.`, m.films && `De spelers zien ze vanaf ${m.films}.`, `Kiezen kan tot de quiz begint: ${m.start}.`]],
  vragen: m => ['de vragen voor de filmquiz zijn nog niet compleet',
    [`De vragen voor ${m.quiz} zijn nog niet compleet.`],
    [`Vul ze aan ${BEHEER}.`, `Dat kan tot ${m.uurEerder}.`, 'Zijn ze er dan niet allemaal, dan gaat de quiz niet door.']],
  'vragen-gezien': m => ['de filmquiz heeft nieuwe vragen nodig',
    [`Er staan vragen bij ${m.quiz} die niet meer meetellen: de spelers zagen ze al voordat hij werd verzet.`],
    [`Zet nieuwe vragen klaar ${BEHEER}.`, `Dat kan tot de quiz begint: ${m.start}.`, 'Telt er een uur ervoor geen enkele vraag meer mee, dan gaat hij niet door.']],
  'te-weinig': m => [`de filmquiz van ${m.dag} gaat niet door`,
    [`${!m.aantal ? 'Niemand had zich opgegeven' : m.aantal === 1 ? 'Er was maar 1 aanmelding' : `Er waren maar ${m.aantal} aanmeldingen`}.`,
      `Daarom gaat ${m.quiz} van ${m.dag} niet door.`],
    ['Je hoeft niets te doen.', m.aantal && 'Wie zich had opgegeven, krijgt ook een mail.', `De volgende weken staan ${BEHEER}.`]],
  ingevuld: m => ['het invulkaartje van de filmquiz is binnen',
    [`De winnaar van ${m.quiz} heeft het invulkaartje ingevuld.`, 'Je kunt de bioscoopkaartjes nu kopen.'],
    [`De film, de bioscoop en de dag staan ${BEHEER}.`, 'Stuur daarna een schermafbeelding van de kaartjes in het gesprek met de winnaar.',
      'Wacht niet te lang: de gekozen dag kan al over drie dagen zijn.']],
  schreef: m => ['een bericht van de winnaar van de filmquiz',
    [`De winnaar van ${m.quiz} heeft je een bericht gestuurd.`],
    [`Lezen en antwoorden doe je ${BEHEER}.`, 'Tot je antwoordt, krijg je over nieuwe berichten hooguit om het halfuur een mail.']],
  kopen: m => ['de bioscoopkaartjes zijn nog niet verstuurd',
    [`De winnaar van ${m.quiz} wacht nog op de bioscoopkaartjes, en de gekozen dag is al binnen twee dagen.`],
    [`Koop ze vandaag nog en stuur ze in het gesprek met de winnaar. Dat gesprek vind je ${BEHEER}.`,
      'Lukt het niet meer, dan kun je daar het invulkaartje opnieuw openzetten. De winnaar kiest dan een andere dag.']],
  'geen-reactie': m => ['het invulkaartje van de filmquiz is niet ingevuld',
    [`De winnaar van ${m.quiz} heeft het invulkaartje niet op tijd ingevuld, of heeft geen account meer.`],
    ['Je kunt de bioscoopkaartjes nu doorgeven aan de volgende in de uitslag.', `Dat gaat niet vanzelf. Je doet het ${BEHEER}.`]]
};

const gesprek = m => `Open ${m.app} en ga naar Vrienden → Chat. In je gesprek met ${m.app}`;
const invullen = m => `${gesprek(m)} vul je in naar welke film je wilt, in welke bioscoop en op welke dag.`;
const DAARNA = 'Daarna kunnen de kaartjes naar iemand anders gaan.';
const SPELER = {
  gewonnen: m => ['de bioscoopkaartjes zijn voor jou',
    ['Gefeliciteerd!', `De twee bioscoopkaartjes van ${m.quiz} zijn voor jou.`],
    [invullen(m), m.tot && `Dat kan tot ${m.tot}. ${DAARNA}`],
    ['Heb je een vraag? Stel hem in dat gesprek.']],
  herinnering: m => ['je bioscoopkaartjes wachten op je keuze',
    [`De twee bioscoopkaartjes van ${m.quiz} zijn voor jou, maar het invulkaartje staat nog open.`],
    [invullen(m), m.tot && `Dat kan nog tot ${m.tot}. ${DAARNA}`]],
  kaartjes: m => ['je bioscoopkaartjes staan klaar',
    [`Je twee bioscoopkaartjes staan klaar. ${gesprek(m)} vind je ze.`],
    ['Kijk even of alles klopt. Is er iets niet goed, schrijf het dan in dat gesprek.', 'Veel plezier bij de film!']],
  'gaat-niet-door': m => [`de filmquiz van ${m.dag} gaat niet door`,
    [`Helaas gaat ${m.quiz} van ${m.dag} niet door.`, 'Er hadden zich te weinig mensen opgegeven.'],
    [`Je hoeft niets te doen. Wanneer de volgende quiz is, zie je in ${m.app} bij Vrienden → Groepen.`, 'Wil je dan meedoen, geef je dan opnieuw op.']]
};

/**
 * Onderwerp en tekst. b: een mail uit quiz_mail_claim (migratie 40): {soort, voor, genre, films_op, start_op, aanmeldingen, tot}.
 * → null als deze functie de soort niet kent voor deze ontvanger: dan is de database nieuwer dan de functie.
 */
export function maakQuizMail(b, appNaam) {
  const maak = { beheerder: BEHEERDER, speler: SPELER }[b.voor]?.[b.soort];
  if (!maak) return null;
  const app = appNaam || 'de app';
  const [kop, ...alineas] = maak({ app, quiz: `de filmquiz over ${GENRE[b.genre] || b.genre}`, dag: inNederland(b.start_op)[0], films: b.films_op && voluit(b.films_op), start: voluit(b.start_op),
    uurEerder: voluit(Date.parse(b.start_op) - 36e5), aantal: b.aanmeldingen, tot: b.tot && voluit(b.tot) });
  if (b.voor === 'speler') {
    const waarom = b.soort === 'gaat-niet-door' ? 'je had opgegeven voor' : 'meedeed aan';
    alineas.unshift(['Hoi,']);
    alineas.push([`Je krijgt deze mail omdat je ${waarom} de filmquiz van ${app}.`]);
  }
  return { onderwerp: `${app}: ${kop}`, tekst: alineas.map(zinnen => zinnen.filter(Boolean).join(' ')).join('\n\n') };
}
