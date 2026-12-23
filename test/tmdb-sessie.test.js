// TMDB via de server (core/tmdb/client.js) als de server je toegangscode afkeurt terwijl hij volgens het toestel nog goed is: één keer verversen, en hetzelfde
// verzoek nog eens. Met de echte supabase-js en een nep-server.
import { mem, nepAuth, json } from './hulp/nepauth.js';
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';

const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, tmdbServer: true, tmdbUit: false });
const { SUPABASE } = await import('../src/core/auth/project.js'), sb = await import('../src/core/auth/supabase.js'), { onthoud } = await import('../src/core/auth/index.js');
const { tmdb } = await import('../src/core/tmdb/client.js');
const S = `sb-${new URL(SUPABASE.url).hostname.split('.')[0]}-auth-token`, BUNDEL = '/functions/v1/tmdb';
afterEach(() => { sb.geefClient().auth.stopAutoRefresh(); sb.zetClientVoorTest(null) });

/** goed(token): keurt de server hem goed? */
function begin(goed) {
  const n = nepAuth(), s = n.sessie(); mem.set(S, JSON.stringify(s)); onthoud({ id: 'acc-1', email: 'anna@x.nl' }); sb.zetClientVoorTest(null);
  n.antwoord = v => (v.wat !== BUNDEL ? null : !goed(v.body.token, s) ? json(401, { fout: 'niet-ingelogd' }) : json(200, { antwoorden: v.body.verzoeken.map(() => ({ status: 200, data: { id: 1 }, at: 5 })) }));
  return n;
}

test('afgekeurd: één keer verversen, en de film komt gewoon', async () => {
  const n = begin((token, s) => token !== s.access_token);
  assert.deepEqual(await tmdb('/movie/1', {}, { geheugen: false }), { id: 1, _at: 5 }); assert.deepEqual(n.wat(), [BUNDEL, 'token verversen', BUNDEL]);
});

test('ook de nieuwe wordt afgekeurd: een gewone, tijdelijke fout, en niet blijven proberen', async () => {
  const n = begin(() => false); await assert.rejects(tmdb('/movie/2', {}, { geheugen: false }), e => e.status === 401 && e.tijdelijk === true);
  assert.deepEqual(n.wat(), [BUNDEL, 'token verversen', BUNDEL]);
});
