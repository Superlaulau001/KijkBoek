# Stap 7: Vrienden, met vier knoppen

**Doel.** De Vrienden-tab met Activiteiten, Chat, Groepen en Ongelezen, volledig gevuld met de demo. De schermen achter een rij komen in stap 8 en 9.

**Lees:** [vrienden-vormen.md](vrienden-vormen.md), de vijf HTML-bestanden `vrienden-*`, `docs/ontwerp/demo.json`, `src/features/vrienden/index.js`, `logic.js`, `screen.js`, `src/features/chat/screen.js` (`chatsHtml`).

## Bestanden

| Bestand | Wat |
| --- | --- |
| `vrienden/bron.js`, `vrienden/demo/demo.json`, `vrienden/demo/bron.js` | de gegevens, zie vrienden-vormen |
| `vrienden/delen.js` | de vier delen, `EERSTE_DEEL = 'act'`, welke te zien zijn, de stip |
| `vrienden/screen.js` | knoppenrij en het gekozen deel |
| `vrienden/activiteiten-screen.js` | deel Activiteiten |
| `chat/lijst-screen.js` | de rij van een gesprek, en de delen Chat en Ongelezen |
| `groepen/kaart-screen.js` | de kaart met het zaaltje, deel Groepen |

De oude demo (`FR`, `ACT`, `CHAT`, `SAMEN`, `drawChat`, venster `chat`) en `samenBlok` vervallen. Het demo-vakje "voorbeeld" bovenaan wordt één rustige regel onderaan elk deel: "Voorbeeld: deze mensen bestaan niet."

## De vier knoppen

`S.soc` is `act | chat | groepen | nieuw`, met `EERSTE_DEEL` als begin (`beginStand`). Een `role="tablist"` met vier knoppen (`data-soc`), padding `8px 14px 4px` plus `--veilig-boven`, gap 6. Elke knop groeit mee (`flex: 1 1 auto`), raakvlak 44, pil met radius 18, 500 op 1rem. Actief: vlak in tekstkleur, tekst in achtergrondkleur. Ongelezen heeft een stip van 8px in accent zolang er iets ongelezen is of een verzoek openstaat. De rij rolt mee weg. Passen de woorden niet (375 breed, Engels, grote letters), dan rolt de rij opzij; nooit twee regels en nooit afgekapt.

Elk deel onthoudt zijn plek. Nog eens op de tab tikken: naar boven, en vanaf een ander deel terug naar Activiteiten.

## Activiteiten

Eén kolom met grote beelden, zonder stories, hartjes of zwevende knop.

- Per item: avatar 40, naam, en daaronder "Zag deze film vanmiddag", "Wil deze film zien" of "Maakte zondag een lijst". Rechts het cijfer, groot en wit. Die hele kop opent Samen (`data-vriend`, werkt vanaf stap 8).
- Beeld over de volle breedte, 4:3; bij "wil zien" 16:9. Tik = Film.
- Titel 600 op 1.375rem, daaronder de tekst als `.citaat`. Rechts een knop om de vriend te schrijven (opent het gesprek) en een plus of vinkje voor je kijklijst; heb je de film gezien, dan staat daar "jij" met je cijfer in geel.
- Een lijst: strook van vier posters, naam, "Lijst met 4 films". Tik = de lijst.
- Direct onder elkaar twee keer dezelfde film: het tweede item krijgt een smalle rij met poster in plaats van het grote beeld.
- Onderaan "Meer" zolang er meer is. Leeg: maatje, "Nog niets te zien" en een knop om vrienden te zoeken (sinds 13.37 naar Zoeken, daarvoor naar Nieuw gesprek).

## Chat

- Alle gesprekken, 1-op-1 en groepen, nieuwste eerst. Rij minstens 76 hoog, maten in de HTML: avatar of groepsteken 54, naam, tijd (`fmtKort`), laatste bericht, teller in accent, en een kleine poster als er in de laatste twaalf berichten een film voorkwam.
- Laatste bericht: in een groep "Sara: Ik neem popcorn mee", van jezelf "Jij: …", een film "Stuurde Fantastic Mr. Fox", een stemming "Wat kijken we zondag?".
- Vriendverzoeken staan bovenaan als rij: "Isa, wil vrienden worden", met kruis en vinkje van 46.
- Rechtsonder een knop van 58 met de pen: "Nieuw gesprek" (stap 8). Hij zweeft boven de tabbalk en bedekt de laatste rij niet.

## Ongelezen

Zelfde rijen, alleen wat ongelezen is plus open verzoeken. Na het openen van een gesprek is de rij weg. Leeg: blij maatje, "Je bent helemaal bij", "Nieuwe berichten komen vanzelf hier."

## Groepen

Per groep een kaart: een klein zaaltje van 172 hoog met het beeld van de laatste film als doek en hooguit zeven stoelen, daaronder naam, "23 mensen, Puck zag Paddington 2" en de teller. Tik = de groep (stap 9). Onderaan "Nieuwe groep". Leeg: een leeg zaaltje met "Nog geen groepen" en die knop.

## Film

Hang `overFilm` aan `registerVriendenVanFilm` uit stap 4: "Je vrienden schreven" werkt nu met de demo.

## Tot stap 8 en 9 klaar zijn

Een tik op een persoon, gesprek of groep opent tijdelijk een kaal venster met de naam. Commit die tussenstand gerust, maar ga direct door.

## Klaar als

- Foto's van de vier delen en van Ongelezen leeg, in nl en en, op 375, 390 en 430.
- Tests voor de demo-bron: volgorde, tellers, verzoek accepteren, teller op nul na `gelezen`, tijden in woorden, en dat er na een herstart niets bewaard is.
- `rook.mjs`: `vrienden-chats` vervangen door een stap per deel.
