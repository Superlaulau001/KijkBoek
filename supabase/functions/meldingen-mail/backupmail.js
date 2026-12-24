// De mails over de backup van de server (docs/plan-backup.md): een waarschuwing als er iets mis is, en één keer per maand dat alles goed gaat. Wanneer
// er wat te mailen valt, beslist de database (intern.backup_bericht, migratie 34). Alleen tijd, grootte en aantallen: nooit iets over iemand.

const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const datum = d => { const [j, m, dag] = d.split('-').map(Number); return `${dag} ${MAANDEN[m - 1]} ${j}` };
const grootte = b => b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} kB` : `${(b / 1e6).toFixed(1).replace('.', ',')} MB`;
const tel = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;
const inhoud = k => `${tel(k.accounts, 'account', 'accounts')}, ${tel(k.films, 'film', 'films')}, ${grootte(k.bytes)}`;
/** Hoe lang de vorige kopie er nog is: Cloudflare gooit hem na 28 dagen weg. */
const nog = k => k.dagen > 0 ? `Die blijft nog ${tel(k.dagen, 'dag', 'dagen')} bij Cloudflare staan.` : 'Die is bij Cloudflare intussen opgeruimd.';
/** Of de geheime sleutel past, kan de server niet weten: die heeft alleen Laurens. */
const PAST = 'Download bij Cloudflare een backup van dit project en draai: node tools/backup-terug.mjs kijk <bestand>';

/** Waar het misging: de codes van supabase/functions/backup/backup.js, en 'klein' van de database. */
const STAP = {
  slot: 'het slot, want de openbare sleutel (BACKUP_SLOT) klopt niet', lezen: 'het lezen uit de database', versleutelen: 'het op slot doen', bewaren: 'het bewaren bij Cloudflare',
  controle: 'het nakijken van wat er bij Cloudflare staat', afronden: 'het opschrijven dat hij klaar is', klein: 'het natellen, want er zaten veel minder accounts of films in dan er op de server staan'
};
/** Wat er opviel aan een kopie. */
const REDEN = {
  accounts: b => `In de backup van ${datum(b.nacht)} zitten ineens veel minder accounts: ${b.nu.accounts}, en de keer ervoor ${b.vorige.accounts}.`,
  films: b => `In de backup van ${datum(b.nacht)} zitten ineens veel minder films: ${b.nu.films}, en de keer ervoor ${b.vorige.films}.`,
  slot: () => `De backup is met een andere sleutel op slot gedaan dan de vorige keer. Heb je zelf geen nieuwe sleutel gemaakt? Dan kan er iemand anders bij Supabase: verander daar meteen je wachtwoord.\nHeb je er wel een gemaakt, kijk dan of hij past. ${PAST}`,
  vol: b => `De backup is bijna te groot om in één keer te maken (${grootte(b.nu.bytes)}). Het lukt nu nog, maar hij moet binnenkort in delen.`
};

const SOORT = {
  geen: b => ['vannacht is er geen backup gemaakt', [
    `Vannacht (${datum(b.nacht)}) is er geen backup van de server gemaakt.`,
    b.pogingen ? `Hij probeerde het ${b.pogingen} keer. Het ging mis bij: ${b.fout ? STAP[b.fout] || b.fout : 'onbekend, hij stopte halverwege. Misschien is de kopie te groot geworden'}.`
      : 'Hij is niet eens begonnen. Waarom, zie je in Supabase bij Edge Functions, backup, Logs. Misschien ontbreekt er een geheim, of staat de functie er niet meer.',
    b.vorige ? `De laatste goede is van ${datum(b.vorige.nacht)}: ${inhoud(b.vorige)}. ${nog(b.vorige)}` : 'Er is ook nog geen eerdere backup.',
    b.vorige?.dagen <= 0 ? 'Er is nu dus geen enkele backup meer. Zoek dit vandaag nog uit.'
      : 'Komende nacht probeert hij het vanzelf opnieuw. Krijg je deze mail twee dagen achter elkaar, zoek het dan uit.', '']],
  kijk: b => [`kijk even naar de backup van ${datum(b.nacht)}`, [
    ...b.redenen.flatMap(r => [REDEN[r] ? REDEN[r](b) : r, '']),
    ...(b.redenen.includes('accounts') || b.redenen.includes('films')
      ? [`Klopt dat niet? Verander dan nog niets op de server. De vorige backup is van ${datum(b.vorige.nacht)}. ${nog(b.vorige)} Hoe je een backup terugzet, staat in docs/terugzetten.md.`, ''] : [])]],
  maand: b => ['de backups gaan goed', [
    `De backup van vannacht (${datum(b.nacht)}) is gelukt: ${inhoud(b.nu)}.`,
    ...(b.vorige ? [`In de afgelopen ${b.nachten} nachten lukte het ${b.gelukt} keer.`]
      : ['Dit is de eerste. Vanaf nu gaat het elke nacht vanzelf.', '', `Kijk nu één keer of je sleutel erop past. Zo niet, dan kan niemand deze backups ooit openen. ${PAST}`]), '',
    'Deze mail komt elke maand. Blijft hij een keer uit, dan is er iets mis met de nachttaken of met de mail zelf.', '',
    ...(b.nacht.slice(5, 7) === '12' ? ['Het is december. Doe deze maand twee dingen:', `1. Kijk of je sleutel nog past. ${PAST}`, '2. Oefen het terugzetten een keer op het testproject (docs/terugzetten.md).', ''] : [])]]
};

/** Onderwerp en tekst. b: wat backup_bericht_claim teruggeeft (migratie 34) */
export function maakBackupMail(b, appNaam) {
  const [kop, regels] = SOORT[b.soort](b);
  return { onderwerp: `${appNaam || 'de app'}: ${kop}`, tekst: [...regels, 'Alles over de backups staat in docs/plan-backup.md.'].join('\n') };
}
