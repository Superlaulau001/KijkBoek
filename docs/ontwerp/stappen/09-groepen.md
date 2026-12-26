# Stap 9: groepen

**Doel.** Een groep met zijn bioscoopzaal, de activiteit eronder, de groepschat en een nieuwe groep, volgens `groep-zaal-1` en `-2`, `groep-zaal-klein`, `-jij`, `-prive`, `-gerold`, `groepschat`, `nieuwe-groep-1`, `-2` en `-vol`. Met de demo.

**Lees:** [vrienden-vormen.md](vrienden-vormen.md), de HTML-bestanden (bij `groep-zaal.html` het eerste deel en de regels rond `<main>`), de zaal in `docs/ontwerp/schermen/stijl.css`, `src/core/sheets.js` (`initSheetSwipe`), `src/core/feedback/config.js`.

Nieuwe map `src/features/groepen/`: `logic.js` (volgorde, rijen, stoelen; puur), `screen.js` (de groep), `zaal.js` (de zaal tekenen en kiezen), `kaart-screen.js` (uit stap 7), `nieuw-screen.js`, `actions.js`, `index.js`, `nl.json`, `en.json`, `style.css`.

## De groep

Venster `groep` met `{ id, gekozen, rol }` en tabbalk. `rol` is de plek in de zaal.

1. **Kop** (`kopBalk`): groepsteken 44, naam, "Milan, Jip, Sara en jij" of vanaf zes mensen "23 mensen". De puntenknop opent `groepMenu`.
2. **Het doek:** het brede beeld (204 hoog) van de film van de gekozen stoel, met zijn zin eroverheen als die er is. Tik = Film.
3. **Filmregel:** titel, "Puck, vanavond", het cijfer groot in wit (van jou: geel), en rechts "jij" met jouw cijfer als jij hem ook zag, of anders een plus of vinkje voor je kijklijst. Tik op de naam = Samen, behalve bij jezelf en bij mensen die geen vriend zijn.
4. **De zaal**, zie hieronder.
5. **Groepschat:** knop in accent, minstens 62 hoog, met het laatste bericht en een donkere teller. Opent het gesprek van de groep.
6. **Activiteit:** wat iedereen in de groep deed, nieuwste eerst: avatar 46, naam en tijd, "zag Paddington 2" met cijfer, "wil Aftersun zien" of "maakte een lijst", de zin als `.citaat`, poster 46 × 69. Twintig tegelijk, dan "Meer".

## De zaal

- **Vijf stoelen per rij**, 74 breed en 114 hoog, gap 4. Elke volgende rij schuift 42 omhoog over de vorige en ligt erbovenop (`z-index`). De maten van hoofd, rugleuning en naam staan in de HTML.
- **Volgorde:** wie het laatst een film keek, zit linksboven. Zelfde moment: op naam. Daarna wie nog niets logde, en als laatste mensen met een privé profiel.
- **Rijen altijd vol:** na de laatste persoon komt de plus-stoel ("Iemand in deze groep zetten") en daarna lege stoelen tot de rij vol is. Is de laatste rij al vol, dan begint er een nieuwe met de plus. Tot en met vier mensen is er één rij.
- **Hooguit drie rijen in beeld.** Bij meer rijen krijgt de zaal klasse `rol`: 272 hoog, rolt binnen zichzelf, met een zachte rand boven en onder. De pagina en de activiteit eronder blijven staan (`overscroll-behavior: contain`). Bij drie rijen of minder rolt er niets en is de hoogte `24 + 114 + 72 × (rijen - 1) - 18`.
- **Vrij uitrollen**, geen vastklikken. Het kleiner worden van rijen naar het doek toe staat achter `@supports (animation-timeline: view())`; op iOS 16 en 17 rolt de zaal gewoon zonder dat effect. Met 'Verminder beweging' ook.
- **Kiezen:** tik op een stoel zet `aria-pressed`, maakt de stoel accent, en wisselt doek en filmregel. Alleen dat deel tekent opnieuw; de zaal blijft op zijn plek. Kleine trilling via `feedback('zaal-stoel')` (nieuw in de config, `selectie`). De eerste stoel is gekozen als je opent.
- **Privé:** het doek is een gordijn (vlak in `zaal-stoel-dicht`) met "De films van Wout zijn privé". Iemand zonder films: "Vera heeft nog niets gelogd."
- **Terug van een film:** dezelfde stoel is gekozen en de zaal staat waar je was. Bewaar `rol` bij het weggaan en zet hem terug na het tekenen.
- Voor VoiceOver is de zaal een groep "Iedereen in Filmclub, 23 mensen"; elke stoel heet naar de persoon, en de filmregel wordt voorgelezen na een keuze (`aria-live="polite"`).

## Groepschat

Hetzelfde venster `gesprek`, met drie verschillen:

- De kop toont het groepsteken en leidt naar de zaal (`naar({ k: 'groep', id })`).
- Naam in de kleur van de persoon boven de eerste van een reeks, avatar 28 naast de laatste. Jouw berichten hebben geen avatar.
- **Stemming:** kaart van 286 met de vraag en twee of drie posters naast elkaar; onder elke poster de avatars van wie erop stemde. Tik = jouw stem, nog eens = weg, een andere = verplaatsen. Alleen in de demo.

## Nieuwe groep

Venster `nieuweGroep` met tabbalk. Naam (1 tot 60 tekens), daaronder een zaaltje waarin jij al zit en waar elke gekozen vriend aanschuift, dan "Wie mag erbij?" met al je vrienden en een vinkje. "Maken" werkt pas met een naam en minstens één ander, en opent daarna de groep. Tot 250 leden (`LEDEN_MAX`). Kom je via de plus-stoel, dan is het hetzelfde scherm zonder naamveld ("Wie mag erbij?", knop "Toevoegen"), zonder wie er al in zit.

## Groepsmenu

`groepMenu`: leden (sinds 13.36 een eigen pagina, zie [groep-beheren](../groep-beheren/README.md)), iemand toevoegen, naam wijzigen (alleen een beheerder), dempen, verlaten (twee tikken). Een gedempte groep telt niet mee voor de stip en heeft een grijze teller.

## Klaar als

- Foto's met 3, 4, 5, 15, 16 en 23 mensen, gerold, privé, zonder films en een nieuwe groep van jezelf.
- Vegen in de zaal opent niets, sluit het venster niet en beweegt de pagina niet, ook aan het begin en het eind. Vegen op de activiteit rolt de pagina.
- Tests voor volgorde, volle rijen (1 tot en met 26 mensen), hoogte, stemmen en de naamregel.
- Controleer in een WebKit-venster (`tools/rooktest/webkit`) of de zaal vloeiend rolt.
- `rook.mjs` opent een groep, kiest een stoel, rolt, gaat naar de chat en terug.
