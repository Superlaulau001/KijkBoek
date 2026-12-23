// Stopt een proef halverwege (een fout, Ctrl-C, een tijdslimiet van buiten), dan gaat zijn onzichtbare Chrome mee dicht. Zonder dit bleven er
// na een afgebroken proef Chromes op de achtergrond doordraaien.
export function sluitMee(ch) {
  process.on('exit', () => ch.kill());
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(1));
}
