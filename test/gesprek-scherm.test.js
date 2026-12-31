// Wat je in een gesprek ziet als er iets niet kan: een bericht dat blijft hangen terwijl er iets binnenkomt, geen vrienden meer, en een geschorst account.
// Met een nagebootste server; de schermen en knoppen zijn die van de app (hulp/groepscherm.js).
import { leegToestel } from './hulp/toestel.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mem } from './hulp/browser.js';
import { flags } from '../src/flags.js';
mem.set('kb-account', JSON.stringify({ id: 'acc-anna' })); globalThis.ResizeObserver = class { observe() {} };
Object.assign(flags, { accounts: true, vrienden: true, chat: true, groepen: true, melden: true, vriendenDemo: false });
const { closeSheet, rust, show, tikOp, topS } = await import('./hulp/groepscherm.js');
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js'), { laadProfiel } = await import('../src/core/gedeeld/profiel.js'), { dispatch } = await import('../src/core/actions.js');
const { addTexts } = await import('../src/core/i18n/index.js'); addTexts('nl', (await import('../src/features/chat/nl.json', { with: { type: 'json' } })).default, 'chat');   // niet chat/index.js: die gaat live, en dan stopt de test niet
await import('../src/features/groepen/index.js'); await import('../src/features/chat/gesprek-actions.js');
const B = await import('../src/features/vrienden/echt-bron.js'), C = await import('../src/features/chat/logic.js'), { vergeetEcht } = await import('../src/features/vrienden/echt-logic.js');
const { vergeetMelden } = await import('../src/features/melden/logic.js');

const ID = '11111111-0000-4000-8000-000000000001', DAG = '2026-12-20T10:00:00.000000+00:00', nee = fout => ({ nee: fout });
let rijen, vriend, geschorst, stuk, vragen;   // vriend = wat de server vindt; geschorst = Anna zelf
const schrijf = (van, tekst, id = crypto.randomUUID()) => { rijen.push({ id, volgnr: rijen.length + 1, van, tekst }); return rijen.at(-1) }, mag = () => vriend && !geschorst;
const server = {
  vrienden: () => (vriend ? [{ gebruikersnaam: 'bob', weergavenaam: 'Bob', status: 'vrienden', sinds: DAG }] : []), mijn_groepen: () => [], gelezen: () => true, ben_ik_geschorst: () => geschorst,
  open_gesprek: () => (rijen || mag() ? ((rijen ||= []), ID) : nee('geen-vriend')),
  stuur({ id, tekst }) { if (!mag()) return nee('kan-niet-sturen'); const b = rijen.find(x => x.id === id) || schrijf('anna', tekst, id); return [{ volgnr: b.volgnr, created_at: DAG }] },
  berichten: ({ na_volgnr: na }) => rijen.filter(b => na == null || b.volgnr > na).map(b => ({ id: b.id, volgnr: b.volgnr, van_mij: b.van === 'anna', gebruikersnaam: b.van, weergavenaam: b.van, tekst: b.tekst, film_id: null, created_at: DAG, verwijderd: false })),
  gesprekken: () => (rijen || []).slice(-1).map(b => ({ id: ID, soort: 'twee', gebruikersnaam: 'bob', weergavenaam: 'Bob', kan_sturen: mag(), ongelezen: 0, gelezen_tot: 0, ander_gelezen_tot: 0, laatste_volgnr: b.volgnr, laatste_van_mij: false,
    laatste_tekst: b.tekst, laatste_moment: DAG }))
};
zetClientVoorTest({
  rpc: async (wat, a = {}) => {
    vragen.push(wat); const r = stuk.has(wat) ? nee('geen internet') : server[wat]?.(a) ?? null; if (!r?.nee) return { data: r, error: null };
    return { data: null, error: r.nee === 'geen internet' ? { message: 'TypeError: Failed to fetch' } : { code: 'P0001', message: r.nee } };
  },
  from: () => ({ select: () => ({ maybeSingle: async () => ({ data: { gebruikersnaam: 'anna', weergavenaam: 'Anna', openbaar: true }, error: null }) }) })
});
const el = s => document.querySelector(s), paneel = el('#panel'), berichten = () => el('#ch-berichten').innerHTML, kaal = html => html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
Object.assign(paneel, { scrollHeight: 2000, clientHeight: 600 }); el('.gomlaag').lastElementChild = { textContent: '' }; Object.assign(el('#ch-tekst'), { value: '', scrollHeight: 40 });
/** Het vak onderaan: openSheet zet alles in #panel, en bij een verandering vervangt het scherm alleen .gvoet (outerHTML). */
const voet = () => kaal(el('.gvoet').outerHTML || /<div class="gvoet">[\s\S]*$/.exec(paneel.innerHTML)[0]);
/** De berichten staan in het begin in #panel, en daarna in hun eigen vak: dat hangt in een echte browser vanzelf samen. */
async function open() { show({ k: 'gesprek', id: ID }, { fresh: true }); await rust(200); el('#ch-berichten').__kbHtml = null; }
async function typ(tekst) { el('#ch-tekst').value = tekst; dispatch('stuurBericht'); await rust(200) }
const terug = () => { paneel.scrollTop = 0; topS().volgt = false; el('.gomlaag').hidden = true }, komtBinnen = async tekst => { schrijf('bob', tekst); await C.laadBerichten(ID); await rust(200) }, melding = () => el('#toast').textContent;
beforeEach(async () => {
  closeSheet(); C.vergeetChat(); vergeetEcht(); vergeetMelden(); leegToestel(); rijen = null; vriend = true; geschorst = false; stuk = new Set(); vragen = [];
  el('#toast').textContent = ''; el('.gvoet').outerHTML = ''; el('#ch-nieuw').textContent = ''; el('#ch-berichten').innerHTML = ''; await laadProfiel(); B.vrienden(); await rust(200);
});

test('er staat een bericht van jou dat niet weg wil: komt er iets binnen terwijl je terugbladert, dan zie en hoor je dat', async () => {
  rijen = []; schrijf('bob', 'hoi'); await open(); stuk.add('stuur'); await typ('dit wil niet weg'); assert.match(kaal(berichten()), /dit wil niet weg/);
  terug(); await komtBinnen('Zullen we vanavond?');
  assert.deepEqual([el('.gomlaag').hidden, el('.gomlaag').lastElementChild.textContent], [false, 'Nieuw bericht']); assert.match(el('#ch-nieuw').textContent, /Zullen we vanavond\?/);
  // gaat dat van jou daarna alsnog weg, dan is dat niets nieuws voor je
  terug(); el('#ch-nieuw').textContent = ''; stuk.clear(); await C.verstuurWachtende(); await rust(200); assert.deepEqual([rijen.at(-1).tekst, el('.gomlaag').hidden, el('#ch-nieuw').textContent], ['dit wil niet weg', true, '']);
});

test('het allereerste bericht van de ander, terwijl er alleen iets van jou stond', async () => {
  rijen = []; schrijf('anna', 'hoi'); await open(); terug(); await komtBinnen('Hé Anna'); assert.equal(el('.gomlaag').hidden, false); assert.match(el('#ch-nieuw').textContent, /Hé Anna/);
});

test('Opnieuw sturen staat er alleen als het kan lukken: wel zonder internet, niet als jullie geen vrienden meer zijn', async () => {
  await B.openMet('bob'); await open(); stuk.add('stuur'); await typ('hoi'); assert.match(kaal(berichten()), /Opnieuw sturen Verwijderen/);
  stuk.clear(); vriend = false; await C.verstuurWachtende(); await rust(300);
  assert.match(kaal(berichten()), /Je kunt hier geen berichten meer sturen\. Verwijderen/); assert.match(voet(), /^Je kunt hier geen berichten meer sturen/);
  assert.deepEqual(B.vrienden().lijst, [], 'de lijst met vrienden liep achter');
  // weer vrienden: het schrijfvak gaat open, en dan heeft het weer zin
  vriend = true; await B.opnieuw(); await rust(300); assert.match(kaal(berichten()), /Opnieuw sturen Verwijderen/); assert.match(el('.gvoet').outerHTML, /id="ch-tekst"/);
});

test('geschorst: je leest dat, en niet dat je alleen met vrienden kunt chatten', async () => {
  geschorst = true; show({ k: 'nieuwGesprek' }); await rust(200); await tikOp('chMet', 'bob'); await rust(200);
  assert.equal(melding(), 'Je account is geschorst. Daarom kun je hier niets sturen.'); assert.equal(topS().k, 'nieuwGesprek');
  // een leeg gesprek dat er al was: het schrijfvak is dicht voordat je iets typt
  rijen = []; await B.openMet('bob'); await open(); assert.equal(voet(), 'Je account is geschorst. Daarom kun je hier niets sturen.');
});

test('geschorst terwijl je het gesprek al open had: na het sturen staat er waarom', async () => {
  rijen = []; schrijf('bob', 'hoi'); await open(); assert.match(paneel.innerHTML, /id="ch-tekst"/); geschorst = true; await typ('hallo'); await rust(300);
  assert.equal(voet(), 'Je account is geschorst. Daarom kun je hier niets sturen.');
});
