# Mascotte: de klapper (stijlgids)

Een levende filmklapper die bij KijkBoek hoort zoals een uil bij een taalapp: hij reageert op wat je doet, maar staat nooit in de weg. Dit document legt vast hoe hij eruitziet en beweegt, zodat elke pose, animatie en latere hertekening (bijv. door een illustrator) bij elkaar past.
Stand: stap 1 (drie concepten om uit te kiezen). Plan en vervolgstappen: zie 'Ontwerpfase' in [later.md](later.md).

## Persoonlijkheid

- Een enthousiaste filmliefhebber op de set: een beetje theatraal, altijd blij dat je er bent, trots als je een film logt.
- Vriendelijk en eerlijk, nooit sarcastisch of zeurderig. Geen schuldgevoel ('je hebt al 3 dagen niets gelogd') zoals sommige leer-apps doen.
- Speelt de hoofdrol in kleine momenten (openen, mijlpaal, eerste film), maar nooit midden in een handeling van de gebruiker.

## Bouw (anatomie)

```
        ●  ●            ogen (concept A: bovenop de klep)
   ╔═╱╱╱╱╱╱╱╱╱╱╗        klep (bewegend), scharnier links
   ●═╲╲╲╲╲╲╲╲╲╲╝        vaste lat met strepen
   ┌────────────┐
   │   ◉    ◉   │       bord = lijf (concept B/C: gezicht hier)
   │  ‿  ⌣  ‿   │
   │ ─── ─┬──── │       krijtvakken (zoals op een echte klapper)
   └────────────┘
     ╰╯    ╰╯           optioneel: rubberen armpjes en beentjes
```

- **Verhoudingen** (viewBox 240×240, voeten op y 222): bord 136×104 met afgeronde hoeken (r 14); latten 144 breed, 18 hoog; klep scharniert links. Ogen groot (r ≈ 17) en dicht bij elkaar: dat leest als 'lief', ook op 48 px.
- **De klep** is het belangrijkste expressiemiddel: openen = verwachting of praten, dichtklappen = actie ('klap!'). De strepen staan op klep en lat in tegengestelde richting, zodat ze dicht een V vormen, zoals bij een echte klapper.
- **Geen tekst op het poppetje** (geen 'SCENE', 'TAKE'): dan hoeft er niets vertaald te worden. Alleen cijfers mogen (bijv. het take-nummer in concept C).
- **Armpjes en beentjes** (optioneel): 'rubber hose' zoals oude tekenfilms: zonder ellebogen, één zachte boog, ronde handschoentjes. Past bij film en blijft rustig.

## Kleur

| Rol | Kleur | Waarom |
|---|---|---|
| Bord | antraciet `#2A303B` → `#1C2029` (verloop) | zwart leest als 'klapper', iets lichter dan zwart blijft zichtbaar op de donkere app |
| Strepen | gebroken wit `#F3F0E8` en zwart `#15181E` | krijtwit in plaats van fel wit: rustiger, filmischer |
| Randlicht | app-accent `#7FB4FF` (dark) | 'licht van het scherm' linksboven: houdt het silhouet los van `#0D1828` |
| Warm accent | goudgeel `#FFC857` | confetti, sterretjes, highlights: het feestelijke tegenwicht van het blauw |
| Mond binnen / tong | `#5A1626` / `#F0646E` | warm en levendig, niet bloederig |
| Blos | `#FF8FA3` op 45 % | alleen op het bord, klein |
| Lijn | `#0A0D12`, 2,5 px | zichtbaar op de lichte achtergrond, valt weg op donker (daar doet het randlicht het werk) |

In de app komen deze kleuren als tokens in `src/styles/tokens.css` (`--mascotte-*`), met een lichte variant zodra het lichte thema er is.

## Licht en vorm

- Eén lichtbron linksboven. Elke vorm krijgt: een basiskleur, een schaduwkant (rechtsonder), een lichte rand (linksboven) en een platte slagschaduw op de grond.
- 'Zacht' (aanbevolen): verlopen tussen twee buurkleuren, glans op de ogen, een smalle donkere band onder de vaste lat (contactschaduw).
- 'Vlak': dezelfde vormen zonder verlopen en glans. Goedkoper om te tekenen, grafischer, maar minder 'premium'.

## Beweging

- **Altijd een beetje leven** (rust): ademen (±1,5 % hoogte, 3,2 s), knipperen om de 2,5–6 s (soms dubbel), af en toe rondkijken, heel soms een klein klep-trekje.
- **Animatieprincipes**: aanloop (even inzakken vóór een sprong of klap), indrukken en uitrekken (squash & stretch, het volume blijft gelijk), naslingeren (klep en armpjes stoppen later dan het lijf), overdrijving bij juichen. Nooit lineair: altijd ease-in/out of overshoot.
- **Duur**: reacties 0,6–1,2 s, groeten tot 1,6 s, feest tot 2 s. Daarna terug naar rust, nooit blijven herhalen.
- **Volgt je vinger** (op de pagina met concepten): de pupillen kijken naar waar je wijst. In de app alleen waar dat logisch is.
- **'Verminder beweging'** (iOS): geen rust-animatie, acties worden één rustige pose (geen sprongen, geen confetti).

## Stemmingen en momenten

| Stemming | Moment in de app (voorstel) | Feedback-gebeurtenis |
|---|---|---|
| Rust | waar hij in beeld is | – |
| Zwaaien / hallo | openingsscherm, hooguit 1× per dag | (nieuw) `app-open` |
| Klappen | film gelogd | `film-beoordeeld` |
| Juichen | mijlpaal (1e film, 10, 50, 100 …) | `mijlpaal` |
| Denken | laden dat langer duurt dan ~1 s | (nieuw) |
| Slapen | app lang niet geopend (bij terugkomst: wakker worden) | (nieuw) |
| Verdrietig | fout of offline (kort, vriendelijk) | `fout` |

Stap 1 laat rust, klappen, hallo en juichen zien; denken, slapen en verdrietig komen in stap 2.

## Techniek (voor in de app)

- SVG in losse onderdelen, aangestuurd door een klein 'rig': een handvol getallen (klephoek, sprong, squash, kijkrichting, knipper, blijheid, mond, armen). Elke stemming is een tijdlijn op die getallen, met naslingeren via veren. Zo kan een illustrator later de tekening vervangen zonder dat de stemmingen veranderen.
- Geen dependency (geen Rive/Lottie), geen inline JavaScript: past in de CSP. Kleuren via tokens. Pas laden als hij nodig is (zoals de deelkaart). `aria-hidden` (versiering), of een `t()`-label als hij iets betekent.
- Formaten: 200 px (openingsscherm), 96–120 px (mijlpaal-melding), 48–64 px (klein in een rij of melding). Onder 40 px niet gebruiken.

## Concepten (stap 1)

- **A. Klep-mond**: de ogen staan bovenop de klep, de klep is de bovenkaak. Als hij opengaat zie je zijn mond. Het meest expressief bij praten en klappen.
- **B. Bord-gezicht**: groot gezicht op het bord (ogen, blos, mondje), de klep is zijn 'pet' die omhoog wipt. Het liefst en het best leesbaar op klein formaat.
- **C. Krijt-gezicht**: het gezicht is met krijt op het bord getekend en wordt bij elke stemming opnieuw 'geschreven'. Bij elke klap gaat het take-nummer omhoog. Het meest eigen en filmisch, minder 'knuffelbaar'.

Keuze van Laurens: _nog open_.
