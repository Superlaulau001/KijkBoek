// De mails over de backup van de server (docs/plan-backup.md): een waarschuwing als er iets mis is, en één keer per maand dat alles goed gaat. Wanneer
// er wat te mailen valt, beslist de database (intern.backup_bericht, migratie 34). Alleen tijd, grootte en aantallen: nooit iets over iemand.

const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const datum = d => { const [j, m, dag] = d.split('-').map(Number); return `${dag} ${MAANDEN[m - 1]} ${j}` };
const grootte = b => b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} kB` : `${(b / 1e6).toFixed(1).replace('.', ',')} MB`;
const tel = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;
const inhoud = k => `${tel(k.accounts, 'account', 'accounts')}, ${tel(k.films, 'film', 'films')}, ${grootte(k.bytes)}`;

/** Waar het misging: de codes van supabase/functions/backup/backup.js. */
const STAP = {
  slot: 'het slot, want de openbare sleutel (BACKUP_SLOT) klopt niet', lezen: 'het lezen uit de database', versleutelen: 'het op slot doen', bewaren: 'het bewaren bij Cloudflare',
  controle: 'het nakijken van wat er bij Cloudflare staat', afronden: 'het opschrijven dat hij klaar is'
};
const REDEN = {
  geen: b => [`Vannacht (${datum(b.nacht)}) is er geen backup van de server gemaakt.`,
    b.pogingen ? `Hij probeerde het ${b.pogingen} keer. Het ging mis bij: ${b.fout ? STAP[b.fout] || b.fout : 'onbekend, hij stopte halverwege. Misschien is de kopie te groot geworden'}.`
      : 'Hij is niet eens begonnen. Staat de functie backup er nog, en zijn alle geheimen ingevuld?',
    b.vorige ? `De laatste goede is van ${datum(b.vorige.nacht)}: ${inhoud(b.vorige)}.` : 'Er is ook nog geen eerdere backup.',
    'Komende nacht probeert hij het vanzelf opnieuw. Krijg je deze mail twee dagen achter elkaar, zoek het dan uit.'],
  accounts: b => [`Er zijn ineens veel minder accounts: eerst ${b.vorige.accounts}, nu ${b.nu.accounts}.`],
  films: b => [`Er zijn ineens veel minder films: eerst ${b.vorige.films}, nu ${b.nu.films}.`],
  slot: () => ['De backup is met een andere sleutel op slot gedaan dan de vorige keer. Heb je zelf een nieuwe sleutel gemaakt, dan klopt dat. Zo niet, dan kan er iemand anders bij Supabase: verander daar meteen je wachtwoord.'],
  vol: b => [`De backup is bijna te groot om in één keer te maken (${grootte(b.nu.bytes)}). Het lukt nu nog, maar hij moet binnenkort in delen.`]
};

/** Onderwerp en tekst. b: wat backup_bericht_claim teruggeeft (migratie 34) */
export function maakBackupMail(b, appNaam) {
  const naam = appNaam || 'de app', uitleg = 'Alles over de backups staat in docs/plan-backup.md.';
  if (b.soort === 'maand') {
    return { onderwerp: `${naam}: de backups gaan goed`, tekst: [
      `De backup van vannacht (${datum(b.nacht)}) is gelukt: ${inhoud(b.nu)}.`,
      b.vorige ? `In de afgelopen ${b.nachten} nachten lukte het ${b.gelukt} keer.` : 'Dit is de eerste. Vanaf nu gaat het elke nacht vanzelf.', '',
      'Deze mail komt elke maand. Blijft hij een keer uit, dan is er iets mis met de nachttaken of met de mail zelf.',
      ...(b.nacht.slice(5, 7) === '12' ? ['', 'Het is december: oefen deze maand het terugzetten een keer op het testproject (docs/terugzetten.md). Dan weet je zeker dat je sleutel nog past.'] : []), '', uitleg].join('\n') };
  }
  const minder = b.redenen.includes('accounts') || b.redenen.includes('films');
  return { onderwerp: `${naam}: ${b.redenen.includes('geen') ? 'vannacht is er geen backup gemaakt' : 'kijk even naar de backup van vannacht'}`, tekst: [
    ...b.redenen.flatMap(r => [...(REDEN[r] ? REDEN[r](b) : [r]), '']),
    ...(minder ? [`Klopt dat niet? Verander dan nog niets op de server. De backup van ${datum(b.vorige.nacht)} staat er nog, en alles tot vier weken terug. Hoe je die terugzet, staat in docs/terugzetten.md.`, ''] : []), uitleg].join('\n') };
}
