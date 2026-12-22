# Plan: de website

Opgesteld 22 december 2026, op verzoek van Laurens: een website die precies de app is. Dezelfde dag aangevuld met pagina's met films die iedereen kan zien, ook zonder account (stap 8). **Dit is alleen een plan. Er is nog niets gebouwd.**

Laurens heeft later nog meer plannen voor de website. Die staan hier niet in, wel wat nodig is om er ruimte voor te houden ('Ruimte voor later').

## In het kort

- **De website wordt geen tweede app.** Het is dezelfde code. De iOS-app is een webpagina in een jasje (Capacitor); de website is die pagina zonder jasje. Wat je in de app verandert, verandert dus ook op de website.
- **Hij draait al in een browser, maar het is nog geen goede website.** Op een laptop zie je een telefoon in het midden van het scherm. De terugknop verlaat de site, en een link naar een film bestaat niet.
- **Twee dingen moeten vooraf goed zijn.** Met twee tabbladen open kun je nu een cijfer kwijtraken (stap 1). En TMDB moet het goed vinden (keuze 1).
- **Volgorde:** eerst veilig, dan online achter een slot voor jou alleen, dan mooi op een groot scherm, dan open voor iedereen samen met deel D. De openbare pagina's met films komen als laatste.
- **Openbare pagina's met films zijn er in twee soorten.** De makers en filmhuizen van Ontdek zijn eigen inhoud, dus daar is TMDB niet voor nodig. Gewone films komen van TMDB en kunnen pas na hun schriftelijke akkoord.
- **Wat het oplevert:** vrienden met Android of alleen een laptop kunnen meedoen met Vrienden. En de App Store vraagt een openbaar adres voor je privacybeleid en voor hulp; dat heb je dan meteen.

## Wat "precies de app" betekent

| | Op je telefoon | Op een laptop of tablet |
| --- | --- | --- |
| Schermen, functies, teksten, kleuren | hetzelfde als de app | hetzelfde als de app |
| Indeling | hetzelfde als de app | gebruikt de breedte: menu links, meer posters naast elkaar |
| Je films, cijfers en chats | hetzelfde account | hetzelfde account |

Een paar dingen gaan in een browser anders:

- Geen trilling, en voorlopig geen pushmeldingen.
- Safari wist de opslag van een website als je zeven dagen Safari gebruikt zonder die website te openen. Dan log je opnieuw in; je films staan op de server. Alleen wat je zonder internet invoerde en nog niet verstuurd was, is dan weg.
- Een nieuwe versie staat meteen op de website. De app loopt achter zolang Apple keurt of iemand nog niet heeft bijgewerkt.

## Wat ik heb nagekeken

Getest op 22 december 2026 in Chrome, met 50 testfilms en zonder account.

| Wat | Uitkomst | Stap |
| --- | --- | --- |
| Twee tabbladen, zelfde film | Tabblad A zet het cijfer van 2,0 op 4,5. Zet je de film daarna in tabblad B op je kijklijst, dan staat het cijfer weer op 2,0. | 1 |
| Twee tabbladen, zelfde nieuwe film | Tabblad B kan hem niet bewaren, maar toont het nieuwe cijfer toch, tot je ververst. | 1 |
| Terugknop met een film open | Je verlaat de site. De app gebruikt de geschiedenis van de browser nergens. | 2 |
| Verversen met een film open | De film is dicht en je staat weer op Start. | 2 |
| Een adres als `/film/550` | De app start niet: hij zoekt zijn bestanden in de verkeerde map. | 2 |
| Links | 0 van de 89 filmkaarten op Start zijn een echte link. | 2 |
| Openingsscherm | Blijft bij elke keer verversen 2 seconden staan. | 3 |
| Geïnstalleerd op Android of een laptop (nagebootst) | De tabbalk valt helemaal buiten beeld. | 3 |
| Privacybeleid | Opent alleen bij het eerste bezoek. Daarna zie je op die plek de app, ook als je bij 'Account maken' op de link tikt. | 3 |
| Grootte van de app | 68 bestanden, samen 2,7 MB. Dat past ruim in een gratis pakket. | 4 |
| Laptop (1440 × 900) | Alles werkt, maar de inhoud is 680 breed. Een gesprek bedekt het midden van de tabbalk. | 5, 6 |
| Toetsenbord | Esc sluit een venster. Page Down doet niets zolang je niet eerst klikt. | 6 |

## Keuzes voor Laurens

| # | Vraag | Voorstel |
| --- | --- | --- |
| 1 | Wat zie je zonder in te loggen? | **Besloten op 22 december 2026: ook pagina's met films**, over makers en filmhuizen én over gewone films. Voorstel voor de volgorde: eerst de makers en filmhuizen van Ontdek, daarna gewone films, zodra TMDB akkoord is (zie hieronder). Tot die tijd is er alleen een welkomstpagina. |
| 2 | Wie mag erop, en wanneer? | **Eerst jij, dan een paar testers, dan iedereen.** De eerste twee achter een slot (gratis tot 50 mensen). Testers pas als er server-backups en een eigen maildienst zijn (deel D). Open voor iedereen tegelijk met de App Store-versie, want dan staan de voorbeelden (`vriendenDemo`, `ontdekDemo`) overal uit. |
| 3 | Waar zetten we hem neer? | **Cloudflare**, gratis. Zie hieronder waarom niet GitHub Pages. |
| 4 | Welk adres (domein)? | De app heet nu **Fillem** (22 december 2026). Kopen na de merkcheck, in deel D. Tot dan een gratis testadres. Straks één domein voor de website, de mails en de links naar de app. |
| 5 | Hoe ziet hij eruit op een groot scherm? | **Kiezen uit schetsen** (stap 5), net als bij de app. |
| 6 | Wanneer beginnen we? | **Nu alleen het bericht aan TMDB.** Bouwen na Vrienden, samen met deel D: dat is de volgorde uit `CLAUDE.md`, en deel D heeft hetzelfde domein en dezelfde mail en voorwaarden nodig. Wil je hem eerder zelf gebruiken, dan kunnen stap 1 tot en met 4 los vooruit. Dat wijkt af van je besluit van 11 december (pas online met een eigen domein en maildienst), maar met het slot erop kan alleen jij erin. |
| 7 | Wat staat er op een openbare pagina? | **Alleen iets over de film:** titel, jaar, poster, maker en verhaal, met een knop naar de app. Niets van gebruikers, want 'openbaar' betekent in de app nu: iedereen mét de app (stap 8). |

**Bij keuze 1: waarom TMDB eerst.** Hun voorwaarden gelden voor apps én websites. Openbare pagina's worden niet verboden, maar ook nergens toegestaan. Wel noemen ze een "destination website", en bezoekers naar zo'n site trekken, als voorbeeld van *commercieel* gebruik. Daarvoor is een schriftelijke afspraak nodig, misschien tegen betaling. Wat ze met die term bedoelen staat er niet bij, en TMDB beslist zelf. Hun FAQ is milder: commercieel is een project dat vooral geld moet opleveren.

Een openbare filmpagina lijkt meer op zo'n website dan een app achter een inlog. Daarom vraagt het bericht beide dingen apart: zegt TMDB nee tegen de openbare pagina's, dan kan de app in de browser misschien nog wel. Begin niet zonder antwoord. Trekt TMDB de sleutel in, dan heeft de app ook geen filmgegevens meer. Zegt TMDB overal nee op, of niets, dan blijft de website achter het slot en maken we alleen de pagina's zonder TMDB openbaar (makers, filmhuizen, privacy, voorwaarden, contact).

**Bij keuze 3: waarom Cloudflare.**

| Host | Uitkomst |
| --- | --- |
| **Cloudflare** | Onbeperkt bezoek gratis, eigen beveiligingsregels, elk adres kan de app openen, een slot, en terug naar de vorige versie als er iets misgaat. Nadeel: je domein moet via Cloudflare lopen (nameservers), en het is een Amerikaans bedrijf dat we in `privacy.html` moeten noemen. |
| GitHub Pages | Raadt zelf af om er wachtwoorden te laten invullen. Eigen beveiligingsregels lijken er niet te kunnen: de uitleg noemt ze niet, en gebruikers melden dat het niet kan. |
| Netlify | Gratis tot ongeveer 15 GB bezoek óf 20 keer publiceren per maand. Dat is krap. |
| Vercel | Gratis alleen voor persoonlijk of niet-commercieel gebruik, en ze mogen je inhoud dan gebruiken om AI te trainen. |

## Stappen

Elke stap eindigt met `npm test`, `npm run regels`, de rooktest (nl en en) en een lokale commit. **Op een telefoon en in de iOS-app verandert er niets**, tenzij het er hieronder bij staat. Dat controleer ik met foto's van ervoor en erna.

Na stap 4 heb je een werkende website voor jezelf. Stap 5 en 6 maken hem mooi op een groot scherm.

### 1. Twee tabbladen zonder verlies (middel)

Elk tabblad heeft een eigen kopie van je films in het geheugen. Bewaart een tabblad iets, dan schrijft het zijn hele kopie van die film weg, ook als die oud is. In de iOS-app speelt dit niet, want daar is maar één venster. De [doorlichting](doorlichting.md) vond daar dan ook geen verlies.

Met een account is de kans kleiner, omdat een tabblad nieuwe gegevens ophaalt als je ernaartoe gaat. Maar de tabbladen delen ook het merkteken "tot hier opgehaald" (`kb-sync-<id>`). Zo kan een tabblad een wijziging missen die het andere al ophaalde, en gaat een oud cijfer naar de server en dus ook naar je telefoon. Dit laatste komt uit de code; ik heb het nog niet nagespeeld.

- Een tabblad vertelt de andere wat er veranderd is (`BroadcastChannel`). Die lezen alleen dat opnieuw (`pasAan` in `core/store/geheugen.js`).
- Vóór het bewaren vergelijken met wat er echt op het toestel staat, niet met de eigen kopie.
- Eén tabblad tegelijk synchroniseert (Web Locks).
- Uitloggen in één tabblad geldt voor allemaal.
- Niet gekozen: maar één tabblad toestaan, zoals WhatsApp. Dat is makkelijker, maar films open je juist graag naast elkaar.
- **Klaar als** de twee proeven uit de tabel goed gaan, ook met een account op het testproject en een telefoon ernaast. Ze worden vaste tests.

### 2. Adressen en de terugknop (middel)

| Adres | Scherm |
| --- | --- |
| `/` | Start, of de welkomstpagina als je niet bent ingelogd |
| `/ontdek`, `/zoeken`, `/vrienden`, `/profiel` | de tabs |
| `/profiel/films`, `/profiel/dagboek`, enzovoort | de onderdelen van Profiel |
| `/film/550`, `/persoon/525`, `/lijst/…`, `/gesprek/…`, `/groep/…` | één film, maker, lijst, gesprek of groep |
| `/privacy`, `/voorwaarden`, `/contact`, later jouw extra pagina's | gewone pagina's, zonder de app |

- In een adres staan alleen id's, nooit een naam of een zoekwoord. Adressen komen in je browsergeschiedenis en in de logboeken van de host.
- Filters en korte vragen krijgen geen eigen adres, maar de terugknop sluit ze wel.
- Open je een link zonder ingelogd te zijn, dan log je eerst in en kom je daarna op de goede plek. Na stap 8 zie je bij een film eerst de openbare pagina.
- Elk scherm krijgt een eigen titel in het tabblad. Cmd-klik op een film opent hem in een nieuw tabblad (`core/actions.js`).
- Techniek: een nieuw bestand `core/adres.js`, aangesloten op `core/router.js`, `core/sheets.js` en `core/shell.js`, want daar loopt alle navigatie al langs. Achter een vlag, en uit in de iOS-app. `base` in `vite.config.js` wordt `/`; daarna in de simulator kijken of de iOS-app nog start.
- **Klaar als** film → maker → film → drie keer terug je op dezelfde plek op Start brengt, verversen overal werkt, en een onbekend adres een nette melding geeft.

### 3. Wat in een browser anders moet (klein)

Dit geldt alleen voor de website. De iOS-app blijft zoals hij is.

- Het openingsscherm verdwijnt zodra de app klaar is (`main.js`, nu vast 2 seconden).
- De geïnstalleerde website neemt de hoogte van het venster, niet van het hele scherm (`fitApp` in `core/viewport.js`). Dan is de tabbalk er weer.
- Inzoomen mag. En houd je een telefoon liggend, dan draait de pagina niet meer een kwartslag: dat past bij een app, niet bij een website.
- De service worker geeft alleen op adressen van de app de app terug. Daarmee werkt het privacybeleid weer, ook in het inlogscherm, waar het in een kader staat.
- Uitnodigen zonder deelmenu (sommige browsers): de tekst kopiëren. Nu staat er dat het binnenkort kan (`features/vrienden/index.js`).
- Icoon en openingsplaatjes in de nieuwe kleuren (stond al in [later.md](later.md)). In het `manifest` vervalt 'altijd rechtop', want een tablet houd je ook liggend.
- **Klaar als** de website geïnstalleerd goed werkt op een laptop en op Android (geleend of nagebootst).

### 4. Online, achter een slot (klein)

- Cloudflare haalt de code van GitHub en bouwt hem zodra `main` verandert. Er komt dus pas een nieuwe versie online als jij akkoord geeft op een push. Eerst draaien de tests en de regels; gaat er iets mis, dan blijft de vorige versie staan. Het project krijgt er geen nieuwe pakketten bij.
- Twee kleine bestanden erbij: de instellingen (welke map, onbekend adres → app) en `_headers` met de beveiligingsregels. Die regels komen uit `csp()` in `tools/pwa-plugin.js`, zodat ze op één plek blijven. Nieuw: andere sites mogen onze site niet in een kader zetten. Onze eigen site wel (`frame-ancestors 'self'`), want zo toont het inlogscherm het privacybeleid.
- **Het slot** (Cloudflare Access) komt op alle adressen, ook op proefversies: alleen jouw e-mailadres komt erdoor. De site praat met het echte Supabase-project, dus zonder slot kan iedereen met de link een account maken.
- Achter het slot heeft de regel voor het `manifest` in `index.html` `crossorigin="use-credentials"` nodig. Anders kun je de website daar niet installeren.
- Het nieuwe adres moet in de functie `tmdb` (`HERKOMST` in `functie.js`), en het oude GitHub-adres eruit. De functie gaat dan opnieuw online, met jouw akkoord.
- Dit vervangt stap 11 van [plan-basis.md](plan-basis.md) (testversie op GitHub Pages). `pages.yml` kan dan weg; dat vraag ik eerst.
- **Klaar als** jij op je laptop en telefoon inlogt en je eigen films ziet, en iemand anders alleen het slot.

### 5. Schetsen voor een groot scherm (middel)

Kan ook eerder, want dit raakt geen code. Ik teken twee richtingen op 1440 breed (laptop) en 820 (tablet), jij kiest per scherm. In allebei staat het menu links. Het verschil: bij **A** opent een film als hele pagina, bij **B** naast de lijst waar je was.

| Scherm | Voorstel voor de schets |
| --- | --- |
| Menu | Links, met de namen erbij. Op een tablet alleen de symbolen. |
| Start | De Top 10 in één keer in beeld; nu vult nummer 1 de helft van het venster. Rijen over de hele breedte, met pijlen. |
| Zoeken | Vier kleurtegels naast elkaar in plaats van twee, en zes of acht posters per rij. |
| Film | Grote poster links, met ernaast je kijkbeurten en alles over de film. |
| Profiel | Zes of acht films per rij in plaats van drie. |
| Vrienden | Links je gesprekken, rechts het gesprek, zoals WhatsApp op een laptop. |
| Ontdek | Blijft zoals hij is, want die is goedgekeurd. We kiezen alleen waar hij op het scherm staat. |
| Korte vragen en filters | Een klein venster in het midden in plaats van onderaan. |
| Inloggen en Instellingen | Een smalle kolom in het midden. |

- **Klaar als** jij per scherm hebt gekozen en dat in `docs/ontwerp/website/README.md` staat.

### 6. De indeling bouwen (groot)

- Bijna alles is opmaak. Onder ongeveer 700 breed blijft alles zoals het is, daarboven gelden extra regels. Er komen geen aparte schermen voor de website.
- Eerst de gedeelde onderdelen: de tabbalk (`ui/tabbar.js`), het venster en de posterroosters. Dan per scherm: Start en Film, Profiel, Zoeken, Vrienden, de rest.
- Lange lijsten worden getekend in blokken van 32 (`core/venster.js`). Dat wordt 24, deelbaar door 3, 4, 6 en 8. Anders vallen er gaten in het rooster. Dat gebeurt nu al op je telefoon, na elke 32 films op Profiel (zie [later.md](later.md)), dus dit verandert daar ook iets.
- Muis en toetsenbord: zien waar je muis op staat, pijlen bij rijen (die hebben nu geen schuifbalk), en meteen kunnen rollen zonder eerst te klikken.
- Posters ophalen in de maat waarin je ze ziet (`ui/poster.js`): scherper waar ze groot staan, kleiner waar ze klein staan.
- Drie punten uit de [doorlichting](doorlichting.md) raken dezelfde code en kunnen beter eerst: 1 (de film krijgt voorrang bij het laden; hier nog belangrijker, want er staan meer posters tegelijk in beeld), 5 (kleinere plaatjes) en 11 (vaste maten eruit, anders kijken we elk scherm twee keer na).
- **Klaar als** jij elk scherm op het testadres hebt goedgekeurd.

### 7. Open voor iedereen, samen met deel D (middel)

- [ ] TMDB heeft schriftelijk laten weten dat de app in de browser mag (vraag 1 in het bericht).
- [ ] Deel D van [plan-fase1-vervolg.md](plan-fase1-vervolg.md) is klaar: server-backups, eigen domein en maildienst, gebruiksvoorwaarden, contactadres.
- [ ] Welkomstpagina: wat Fillem is, inloggen, App Store, privacy, voorwaarden en de vermelding van TMDB.
- [ ] `privacy.html` noemt het hostingbedrijf, want dat ziet het IP-adres van bezoekers.
- [ ] `RELEASE=1 npm run regels` hoort bij het bouwen: geen voorbeelden en geen testknoppen.
- [ ] Een rem op nepaccounts van bots: de limieten van Supabase nagekeken.
- [ ] Noodknop: een vlag op afstand waarmee de website alleen nog de welkomstpagina toont.
- [ ] Nagekeken in Safari, Chrome, Firefox en Edge, met alleen het toetsenbord en met VoiceOver.
- [ ] `APP_LINK` ingevuld: uitnodigingen krijgen een link, die de app opent als je hem hebt.
- [ ] Afgesproken dat databasewijzigingen blijven werken met oudere appversies (`min_versie`).
- [ ] Dan pas het slot eraf.

### 8. Openbare pagina's met films (groot)

| Soort | Mag het? | Wanneer |
| --- | --- | --- |
| Makers en filmhuizen van Ontdek | Ja, dit is eigen inhoud. Alleen de poster bij een antwoord van een maker komt van TMDB; die laten we hier weg. Elke maker en elk filmhuis moet wel toestemming geven voor de website. Het privacybeleid noemt nu alleen de app. | Zodra er echte inhoud op Ontdek staat |
| Gewone films | Alleen als TMDB ja zegt op vraag 2 in het bericht. | Daarna |

- **Lichte pagina's die de server klaarzet.** De app laat zonder account alleen het inlogscherm zien. Google en WhatsApp (voor het voorbeeld bij een link) zien dan dus niets van de film. Cloudflare kan alleen voor deze adressen servercode draaien; de app zelf blijft gewone bestanden.
- **Eén adres voor iedereen.** `/film/550` opent de app als je bent ingelogd, en anders de openbare pagina met een knop naar de app. Zo werkt een gedeelde link bij iedereen. 'Delen' op het filmscherm stuurt die link dan mee.
- **Wat erop staat bij een gewone film:** titel, jaar, poster, maker en verhaal, met het TMDB-logo, de TMDB-zin en een link naar TMDB. Geen cijfers van TMDB, net als in de app.
- **Niets van gebruikers:** geen namen, cijfers, reviews, lijsten of profielen. 'Openbaar' betekent in de app en in `privacy.html` nu: iedereen mét de app, en niet heel internet. Wil je dat later anders, dan wordt het een aparte keuze per gebruiker, die standaard uit staat.
- **Een eigen weg naar de gegevens.** De functie `tmdb` werkt alleen met een account, en `ontdek()` ook. Dat blijft zo. Er komt een kleine leesfunctie bij, voor gepubliceerde makers en filmhuizen en voor films die al in onze cache staan. Anders kan een bot via ons heel TMDB opvragen. Dit gaat eerst naar het testproject, met jouw akkoord.
- **Regels van TMDB:** niets langer dan 6 maanden bewaren, en de noodknop `tmdbUit` zet ook de pagina's met gewone films uit. AI-bots weren we, want hun gegevens mogen niet voor AI gebruikt worden. Google mag gewone films pas vinden als TMDB dat goed vindt.
- Eerst weer schetsen, voor telefoon en laptop. Jij kiest.
- **Klaar als** een link in WhatsApp een voorbeeld met titel en beeld geeft, iemand zonder account de pagina ziet, en jij er ingelogd meteen de app mee opent.

## Wat Laurens zelf moet doen

1. De keuzes hierboven.
2. Het bericht aan TMDB sturen (tekst hieronder). Dat kan nu al, en het antwoord bepaalt wat er openbaar mag.
3. Vraag je een maker of filmhuis om toestemming, vraag het dan meteen voor de app **en** de website. Anders moet je het later nog een keer vragen.
4. Bij stap 4: een Cloudflare-account maken, met inloggen in twee stappen, en het koppelen aan GitHub. Voor het slot vraagt Cloudflare je betaalgegevens, ook al kost het gratis pakket niets.
5. Bij deel D: een domein kopen, als de naam vaststaat.
6. Akkoord geven bij elke push en bij elke wijziging op de server (de functie `tmdb` in stap 4, de leesfunctie in stap 8).

## Kosten

| Wat | Bedrag |
| --- | --- |
| Hosting en slot | € 0 |
| Openbare pagina's (stap 8) | € 0 tot 100.000 pagina's per dag. Meer kan vanaf $ 5 per maand. |
| Domein | Een `.nl` vanaf ongeveer € 5 per jaar zonder btw. Is voor deel D toch al nodig. |
| Supabase en maildienst | Niets extra door de website. De betaalde pakketten horen al bij de lancering. |
| TMDB | € 0 zolang het niet commercieel is. Vindt TMDB van wel, dan is het bedrag onbekend. |

## Ruimte voor later

- Extra pagina's krijgen een eigen adres naast de app (bijvoorbeeld `/over`). De service worker laat ze door (stap 3).
- Ze staan op hetzelfde domein, dus wie is ingelogd, is dat daar ook.
- Vanaf stap 8 draait er servercode bij Cloudflare. Die kan later ook een formulier verwerken.
- Al bekend voor later: webpush, Inloggen met Apple op het web, en "Stuur je film in" als formulier.

Twee dingen veranderen dit plan nog, dus die hoor ik graag zodra je ze weet:

1. Pagina's waar **anderen iets op zetten**: dan is moderatie nodig.
2. Alles wat **geld oplevert**: eerst een licentie van TMDB (zie `CLAUDE.md`).

## Regels die blijven

Geen TMDB-gegevens zonder inloggen zolang TMDB daar geen schriftelijk akkoord voor gaf, geen tracking of advertenties (dus ook de bezoekersteller van Cloudflare uit), geen YouTube-speler, en het TMDB-logo, de TMDB-zin en de JustWatch-vermelding blijven staan. De TMDB-sleutel komt nooit in de website.

## Bericht aan TMDB (concept)

Laurens stuurt dit zelf naar sales@themoviedb.org, het adres uit de [FAQ van TMDB](https://developer.themoviedb.org/docs/faq). Je land staat erin omdat ze daarom vragen. Bewaar het antwoord, want dat is je bewijs.

Onderwerp: *API terms: website for a free film diary app*

> Hi, I'm a student in the Netherlands. I'm building a free film diary app for iOS with the TMDB API. It is non-commercial: no ads, no payments and no affiliate links. The app shows the TMDB logo and the required notice.
>
> I would like to add a website. Your API terms mention a "destination website" as an example of commercial use, so I want to ask before I publish anything:
>
> 1. May I offer the same app in a web browser, for people who log in?
> 2. May I also publish one public page per film, which people can open without an account? It would show the title, year, poster, director and overview, with the TMDB logo and notice, a link to the film on TMDB and a button to open it in my app. May search engines list these pages?
>
> If either of these needs a commercial agreement, what would it cost for a project like this?

## Bronnen

Bekeken op 22 december 2026.

- TMDB: [API-voorwaarden](https://www.themoviedb.org/api-terms-of-use) (versie 20 oktober 2023, punt 2.A) en [FAQ](https://developer.themoviedb.org/docs/faq)
- Cloudflare: [kosten](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [beveiligingsregels](https://developers.cloudflare.com/workers/static-assets/headers/), [adressen](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/), [domein](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/), [slot](https://developers.cloudflare.com/workers/configuration/cloudflare-access/), [betaalgegevens](https://developers.cloudflare.com/cloudflare-one/setup/), [servercode](https://developers.cloudflare.com/workers/platform/limits/) en [AI-bots weren](https://developers.cloudflare.com/ai-crawl-control/)
- Apple: [privacybeleid](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information) en [hulpadres](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information). MDN: [manifest](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest)
- [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), [Netlify](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/), [Vercel](https://vercel.com/legal/terms)
- [WebKit over de zeven dagen](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/) en [SIDN over de prijs van .nl](https://www.sidn.nl/en/our-prices)

## Stand

- [x] Keuze 1: openbare pagina's over makers, filmhuizen én gewone films (22 december 2026)
- [ ] Keuze 2 tot en met 7
- [ ] Bericht aan TMDB verstuurd, antwoord binnen
- [ ] 1 Twee tabbladen zonder verlies
- [ ] 2 Adressen en de terugknop
- [ ] 3 Wat in een browser anders moet
- [ ] 4 Online, achter een slot
- [ ] 5 Schetsen voor een groot scherm
- [ ] 6 De indeling bouwen
- [ ] 7 Open voor iedereen, samen met deel D
- [ ] 8 Openbare pagina's met films
