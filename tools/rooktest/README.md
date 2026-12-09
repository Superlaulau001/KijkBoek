# Rooktest

Een automatische klikdoorloop door de hele app. Gebruik hem na een grote wijziging, om te controleren dat alles nog hetzelfde werkt.

De test:

1. start een verse, onzichtbare Chrome;
2. importeert een echte backup;
3. doorloopt alle tabs en de belangrijkste sheets en acties (beoordelen, kijklijst, lijst maken, zoeken + filters, snel raten, alles wissen, …);
4. schrijft de zichtbare tekst per stap, en eventuele fouten uit de console, naar een JSON-bestand.

Dat bestand vergelijk je daarna met een eerdere run (de referentie).

## Gebruik

```sh
npm run telefoon                           # dev-server op poort 5173 (nodig: window.__kb bestaat alleen in dev); draait hij al, sla dit over
node tools/rooktest/rook.mjs http://localhost:5173/ backups/kijkboek-backup-2026-12-09.json backups/rooktest-uit.json
python3 tools/rooktest/vergelijk.py backups/rooktest-ref.json backups/rooktest-uit.json
```

- Uitkomst `0 verschillen` en `0 fouten/waarschuwingen` betekent dat alles in orde is.
- De referentie en de uitvoer bevatten gegevens uit je echte backup. Zet ze daarom alleen in `backups/`, want die map gaat nooit in git.
- Elke run krijgt een eigen tijdelijk Chrome-profiel, zodat een vorige run de uitkomst niet beïnvloedt.

## Verschillen beoordelen

- Lijsten met films van TMDB (Voor jou, Ontdek, zoekresultaten) veranderen soms vanzelf, omdat TMDB-gegevens wijzigen. Bij twijfel kun je A/B-testen:
  1. `git stash -u`
  2. test draaien op de vorige versie
  3. `git stash pop`

  Geeft de vorige versie hetzelfde verschil, dan komt het niet door jouw wijziging.
- Is een verschil verklaard of bewust, maak dan de nieuwe uitvoer de referentie: kopieer `rooktest-uit.json` naar `rooktest-ref.json`.
- Na stap 6 (opslagmigratie) verandert de vorm van `__kb.store`. Pas dan de stappen `lijst-maken`, `beoordelen`, `kijklijst-aan`, `eind` en `wissen` in `rook.mjs` aan, en maak een nieuwe referentie.
