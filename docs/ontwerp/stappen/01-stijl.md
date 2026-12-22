# Stap 1: kleuren, letters en statusbalk

**Doel.** De hele app krijgt de nieuwe kleuren en letters, zonder dat er al een scherm verandert van indeling. Daarna ziet alles er samenhangend uit, ook waar nog niets is getekend. Versie `12.0`.

**Lees:** `docs/ontwerp/schermen/stijl.css`, `src/styles/tokens.css`, `src/styles/base.css`, `test/stijl.test.js`, `src/core/statusbalk.js`.

## 1. Lettertypen

Zes bestanden naar `public/fonts/`, allemaal SIL Open Font License. Controleer na het downloaden de grootte en dat een woff2 begint met `wOF2`.

| Van | Naar | Bytes |
| --- | --- | --- |
| `https://cdn.jsdelivr.net/fontsource/fonts/jost:vf@5.3.1/latin-wght-normal.woff2` | `jost.woff2` | 26.576 |
| `https://cdn.jsdelivr.net/fontsource/fonts/jost:vf@5.3.1/latin-ext-wght-normal.woff2` | `jost-ext.woff2` | 17.104 |
| `https://cdn.jsdelivr.net/fontsource/fonts/literata@5.3.1/latin-400-italic.woff2` | `literata-cursief.woff2` | 21.148 |
| `https://cdn.jsdelivr.net/fontsource/fonts/literata@5.3.1/latin-ext-400-italic.woff2` | `literata-cursief-ext.woff2` | 17.576 |
| `https://raw.githubusercontent.com/google/fonts/main/ofl/jost/OFL.txt` | `jost-OFL.txt` | 4.384 |
| `https://raw.githubusercontent.com/google/fonts/main/ofl/literata/OFL.txt` | `literata-OFL.txt` | 4.389 |

- `@font-face` in `base.css`: Jost met `font-weight: 100 900`, `font-display: block`; Literata `400 italic`, `font-display: swap`. De ext-bestanden krijgen de `unicode-range` die nu bij Lalezar-ext staat.
- Vervang `lalezar` in `index.html` (preload → `jost.woff2`), `tools/pwa-plugin.js:16-17` (alle vier de woff2-bestanden vooraf bewaren) en `public/privacy.html:10`.
- De oude lettertypen gaan weg met `git rm` als dat mag (zie het plan, **Mag en mag niet**). Zoek eerst met `grep` of niemand ze nog noemt.

## 2. Tokens

Neem alle waarden uit `stijl.css` over in `tokens.css`, met een korte uitleg per rol. Verder:

| Token | Waarde |
| --- | --- |
| `--font-tekst`, `--font-kop`, `--font-cijfer` | Jost (de laatste twee verwijzen naar de eerste) |
| `--font-mens` | Literata, altijd cursief: klasse `.citaat` in `base.css` |
| `--tekst-xs` … `--tekst-2xl` | .8125, .9375, 1, 1.0625 (base), 1.125 (lg), 1.375 (xl), 1.75 rem |
| `--regelhoogte` | 1.4 |
| `--zij` | 20px |
| `--radius-sm`, `md`, `lg`, `xl` | 5px (poster), 8px, 10px (veld, tegel), 16px (bericht) |
| `--kleur-balk`, `--kleur-op-balk` | #86A8FF, #050A2E. De rol blijft "hoofdknop en wat aan staat", niet meer de kleur van een balk. |
| `--kleur-op-balk-waas` | rgba(238, 242, 255, .12) |
| `--kleur-accent-zacht` | rgba(134, 168, 255, .16) |
| `--kleur-waas` | rgba(3, 6, 28, .7) |
| `--kleur-papier`, `--kleur-op-papier` | #FFFFFF, #050A2E |
| `--kleur-ster` | #86A8FF (de ster op een poster) |
| `--kleur-cijfer` | #FFFFFF |

Kleurtegels op Zoeken: `--kp-…` is de tegel, nieuw is `--kp-tekst-…` voor de tekst erop. Alle paren halen minstens 6,3.

| Tegel | Kleur | Tekst | | Tegel | Kleur | Tekst |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | #F7D65A | #050A2E | | 8 | #5A2F96 | #FFFFFF |
| 2 | #7C1428 | #FFFFFF | | kerst | #B3202E | #FFFFFF |
| 3 | #F5A3BB | #050A2E | | halloween | #F2801E | #050A2E |
| 4 | #3850D8 | #FFFFFF | | oudnieuw | #3A2FA8 | #FFFFFF |
| 5 | #BCE0EF | #050A2E | | pasen | #CDE58A | #050A2E |
| 6 | #FF8A5C | #050A2E | | valentijn | #F07A9E | #050A2E |
| 7 | #8FD3B2 | #050A2E | | | | |

Avatars: van 8 naar 16 kleuren (`AVATAR_KLEUREN` in `src/ui/avatar.js`), want in een zaal zitten veel mensen bij elkaar. Geel ontbreekt met opzet: dat is van de gebruiker zelf.

`#F2A365 #9DB8FF #7ED3A5 #F29BC4 #7FD6E8 #C9A6F5 #F7B7A3 #A8E07F #FF9B8A #8FE0D0 #D9C2A0 #E3A5E0 #B5C7F2 #F0C08A #D6B0F0 #B9C0D8`, letters `--avatar-tekst: #0A1240`.

`test/avatar.test.js` legt twee kleurnummers vast; bereken die opnieuw.

## 3. Opmaak die meeverandert

- **Vet.** Jost heeft hier drie gewichten. In CSS wordt 700, 800 en 900 overal 600; zet `b, strong { font-weight: 600 }`; `.mq` en `.num` worden 600 met `letter-spacing: -.01em`. Zoek met `grep -n "font-weight:[789]00\|font:[789]00\|font: [789]00" -r src`.
- **Ruimte boven letters.** Lalezar hing laag, dus overal staan ongelijke paddings (`3px 5px 1px`). Kijk na of cijfers en knoppen nu in het midden staan; `.cijfer` krijgt `padding: 2px 5px`.
- **Balk en rand.** `.balk`, `header.top` en `#scroller` (`oud.css:59`, een verloop van twee kleuren) worden de achtergrondkleur. Knoppen `.rond` in een balk: vlak-2 met tekstkleur. Stap 2 maakt de balk af.
- **Sterren.** `.sterren` vult met `--kleur-jij`. Buiten een poster is jouw cijfer geel (`.sc`, `.sval`) en dat van een ander wit (`.sc.ander`).
- **Papier.** De scheve witte strook (`.bericht`, `.toast::before`) wordt recht: melding = wit vlak, radius 10, tekst `op-papier`. Stap 3 haalt de strook van de posters op Start.
- **Deelkaart** (`src/features/film/share.js`): laadt nu `400 100px Lalezar`. Maak daar Jost 600 van voor koppen en cijfer, Jost 400 voor gewone regels en Literata cursief voor de review; laad beide met `document.fonts.load`. De ster naast jouw cijfer op de poster is accent.
- `index.html` (`theme-color`), `src/pwa/manifest.template.json` (`background_color` en `theme_color`): `#050A2E`.

## 4. Statusbalk

De achtergrond is overal donker, dus `statusbalk.js` kiest altijd lichte tekst (`Style.Dark`). `isDonkerBoven` en zijn test vervallen; houd `startStatusbalk` simpel. Staat er een foto achter de statusbalk (Profiel, een groep), dan komt daar een donker verloop overheen; dat hoort bij die schermen.

## 5. iOS en docs

- `node tools/ios-native.mjs`: neemt de achtergrond over in `capacitor.config.json`, het opstartscherm en de storyboard.
- Herschrijf `docs/stijl.md` voor het nieuwe uiterlijk: naam **"Donkerblauw"**, de regels uit `docs/ontwerp/README.md` in het kort, de kleurtabel met echte waarden, en waar een onderdeel staat. Hooguit 50 regels.
- `CLAUDE.md`: de verwijzing naar de stijl "Aangeplakt" bijwerken.

## Klaar als

- `test/stijl.test.js` klopt: zelfde controles met de nieuwe waarden, plus: `jij` op `achtergrond`, `vlak` en `vlak-2`; `tekst-zacht` op `vlak-2`; `tekst` op `helder`; elke tegel tegen zijn tekst; elke avatar tegen `avatar-tekst`. Minstens 4,5; `rand` minstens 3; `ster-leeg` minstens 2,5.
- `grep -rni "lalezar\|FFA877\|272C8A" src index.html tools public/privacy.html capacitor.config.json` vindt niets.
- Je hebt van alle tabs, een film, Instellingen, het inlogscherm (`ALLEEN=inloggen` met `--inlogscherm`) en snel raten een foto bekeken: geen oranje, geen onleesbare tekst, geen afgekapte letters.
