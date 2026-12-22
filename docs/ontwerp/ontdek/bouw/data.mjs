// data.mjs: alles wat verzonnen is voor Ontdek, op één plek. Vandaag = dinsdag 22 december 2026.
export const MAKERS = {
  yara: { naam: 'Yara Boumans', v: 'Yara', a: 'Boumans', oud: 23, plaats: 'Heerlen', titel: 'Frituur', film: 'frituur', min: 14, rol: 'regie en kroketten', zin: 'Om vier uur ’s nachts bestelt iemand honderd kroketten.', zegt: 'Ik mocht de snackbar lenen tot vijf uur ’s ochtends. Om half zes stond de eerste klant er alweer.', tint: '#F9B23C' },
  bo: { naam: 'Bo Tan', v: 'Bo', a: 'Tan', oud: 19, plaats: 'Den Helder', titel: 'Opa belt de zee', film: 'zee', min: 11, rol: 'regie en kleinkind', zin: 'Elke avond om zeven uur. De zee neemt nooit op.', zegt: 'Opa wilde eerst niet meedoen. Nu vraagt hij elke dag wanneer deel twee komt.', tint: '#3F6BE0' },
  teun: { naam: 'Teun Akkerhuis', v: 'Teun', a: 'Akkerhuis', oud: 21, plaats: 'Assen', titel: 'Wacht op groen', film: 'groen', min: 9, rol: 'regie en verkeer', zin: 'Een man wacht op het groene licht. Het hele dorp wacht mee.', zegt: 'Dat stoplicht bestaat echt. Het springt nooit op groen, ik heb het de gemeente gevraagd.', tint: '#EC6A5E' },
  ravi: { naam: 'Ravi Kanhai', v: 'Ravi', a: 'Kanhai', oud: 24, plaats: 'Den Haag', titel: 'Derde verdieping', film: 'lift', min: 7, rol: 'regie en taart', zin: 'Twee buren, een kapotte lift en een taart voor iemand anders.', zegt: 'De lift is van karton. De taart was echt, en die is op.', tint: '#EF8FA0' },
  fleur: { naam: 'Fleur Hoekzema', v: 'Fleur', a: 'Hoekzema', oud: 22, plaats: 'Leeuwarden', titel: 'Kunstgras', film: 'gras', min: 16, rol: 'regie en doelpunten', zin: 'Na de wedstrijd blijft de keeper gewoon liggen.', zegt: 'We hadden het veld tot tien uur. Om vijf over tien ging het licht uit, en dat zie je.', tint: '#2FAE62' },
  ayla: { naam: 'Ayla Demirci', v: 'Ayla', a: 'Demirci', oud: 26, plaats: 'Tilburg', titel: 'Mijn broer is een caravan', film: 'caravan', min: 19, rol: 'regie en zus', zin: 'Cem woont in de voortuin. Voor even, zegt hij. Dat was in maart.', zegt: 'Mijn broer speelt zichzelf. De caravan ook.', tint: '#FF4B82' },
  kofi: { naam: 'Kofi Bakker', v: 'Kofi', a: 'Bakker', oud: 25, plaats: 'Almere', titel: 'Zondag, alles dicht', film: 'karton', min: 8, rol: 'regie, lijm en dozen', zin: 'Iemand zoekt brood in een stad van karton.', zegt: 'Er zitten 61 dozen in. Mijn huisgenoten konden drie maanden niet bij de koelkast.', tint: '#D9A05A' },
};
/** Filmhuizen in de volgorde van de straat. */
export const HUIZEN = {
  was: { naam: 'De Wasserette', plaats: 'Tilburg', stoelen: '24 stoelen', zin: 'Je zit tussen de wasmachines. Je was doen mag gewoon.', kort: 'Tussen de wasmachines.', maker: 'yara', dag: 'wo', nr: 23, maand: 'december', tijd: '20.30', erbij: 'Yara is erbij' },
  boot: { naam: 'De Fuik', plaats: 'Den Helder', stoelen: '31 plekken', zin: 'Een oude garnalenboot met een zeil als doek. Waait het, dan beweegt het beeld mee.', kort: 'Een boot met een zeil als doek.', maker: 'bo', dag: 'zo', nr: 27, maand: 'december', tijd: '19.00', erbij: 'Bo komt, en opa ook' },
  toren: { naam: 'Onder de Toren', plaats: 'Kampen', stoelen: '80 stoelen', zin: 'Een kerk met een filmdoek. Neem een kussentje mee, de banken zijn van hout.', kort: 'Een kerk met een filmdoek.', maker: 'teun', dag: 'di', nr: 22, maand: 'december', tijd: '20.00', erbij: 'Vanavond al' },
  trap: { naam: 'Het Trapgat', plaats: 'Middelburg', stoelen: '19 treden', zin: 'Iedereen krijgt een eigen trede. Vol is vol.', kort: 'Iedereen een eigen trede.', maker: 'ravi', dag: 'di', nr: 29, maand: 'december', tijd: '20.00', erbij: 'Ravi neemt taart mee' },
  kas: { naam: 'De Kas', plaats: 'Venlo', stoelen: '45 stoelen', zin: 'Begint pas als het donker is. Je zit tussen de tomaten.', kort: 'Tussen de tomaten.', maker: 'fleur', dag: 'wo', nr: 30, maand: 'december', tijd: '21.00', erbij: 'Fleur is erbij' },
  bad: { naam: 'Bad Noord', plaats: 'Winschoten', stoelen: '62 stoelen', zin: 'Een oud zwembad zonder water. De beste plekken zijn in het diepe.', kort: 'Een zwembad zonder water.', maker: 'ayla', dag: 'za', nr: 2, maand: 'januari', tijd: '20.00', erbij: 'Ayla komt met haar broer' },
};
/** Extra filmhuizen voor de kaart. */
export const MEER = {
  nul: { naam: 'Zaal Nul', plaats: 'Heerlen', stoelen: '36 stoelen', zin: 'In een parkeergarage. Inrijden mag.', maker: 'kofi', dag: 'za', nr: 26, maand: 'december', tijd: '21.00' },
  stal: { naam: 'De Stal', plaats: 'Winterswijk', stoelen: '28 stoelen', zin: 'De koeien kijken mee.', maker: 'teun', dag: 'zo', nr: 27, maand: 'december', tijd: '15.00' },
  bakker: { naam: 'Achter de Bakker', plaats: 'Gouda', stoelen: '22 stoelen', zin: 'Na de film is er brood.', maker: 'kofi', dag: 'wo', nr: 23, maand: 'december', tijd: '19.30' },
  lokaal: { naam: 'Lokaal 3', plaats: 'Leeuwarden', stoelen: '30 stoelen', zin: 'Een oud klaslokaal. Achterin zit je het leukst.', maker: 'fleur', dag: 'ma', nr: 28, maand: 'december', tijd: '20.00' },
};
/** De klassenfoto: naam, film en één zin. */
export const KLASDATA = {
  tycho: ['Tycho Wolters', 'Stil, opname', 'Over iemand die nooit stil is.'], selma: ['Selma Karaca', 'Kassa zes', 'Er is altijd één rij die sneller gaat.'], noud: ['Noud van Eck', 'Kip in de gang', 'De kip doet al haar eigen stunts.'], wies: ['Wies Hamelink', 'Niks aan de hand', 'Zes minuten lang gaat alles goed. Dat is het enge.'], idris: ['Idris Haddou', 'Weer te laat', 'Gefilmd in een echte trein met echte vertraging.'],
  pleun: ['Pleun Boersma', 'Zwemles voor vaders', 'Documentaire over acht mannen en één kurk.'], kofi: ['Kofi Bakker', 'Zondag, alles dicht', 'Een hele stad van 61 dozen.'], ayla: ['Ayla Demirci', 'Mijn broer is een caravan', 'De broer speelt zichzelf. De caravan ook.'], ravi: ['Ravi Kanhai', 'Derde verdieping', 'De lift is van karton, de taart was echt.'], mina: ['Mina Petrović', 'De laatste tompouce', 'Twee zussen, één gebakje, geen vork.'],
  bo: ['Bo Tan', 'Opa belt de zee', 'Opa wil graag een deel twee.'], fleur: ['Fleur Hoekzema', 'Kunstgras', 'Na de wedstrijd blijft de keeper liggen.'], yara: ['Yara Boumans', 'Frituur', 'Deze week in het zonnetje.'], teun: ['Teun Akkerhuis', 'Wacht op groen', 'Het stoplicht bestaat echt.'],
};
export const DAGEN = { ma: 'maandag', di: 'dinsdag', wo: 'woensdag', do: 'donderdag', vr: 'vrijdag', za: 'zaterdag', zo: 'zondag' };
/* controle: klopt de weekdag bij de datum? */
for (const [k, h] of Object.entries({ ...HUIZEN, ...MEER })) { const d = new Date(h.maand === 'januari' ? 2027 : 2026, h.maand === 'januari' ? 0 : 11, h.nr), w = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'][d.getDay()]; if (w !== h.dag) throw new Error(`${k}: ${h.nr} ${h.maand} is ${w}, niet ${h.dag}`); if (!MAKERS[h.maker]) throw new Error(k + ': maker ' + h.maker) }
