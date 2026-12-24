// tests/trigger-world.mjs's panel helpers leave no socket in fetch's pool. The panel server runs in this process: when a test holds the loop past its 5 s keep-alive, the next fetch reuses a pooled socket the server
// is closing and fails with ECONNRESET. Real server, real HTTP; the connections fetch opens are counted from undici's own diagnostics channel. $0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import diagnostics from 'node:diagnostics_channel';
import { panel } from './trigger-world.mjs';

test('a request with no token closes its socket like the others: the next request opens a new one', async () => {
  const p = await panel();
  let connects = 0;
  const count = () => { connects += 1; };
  diagnostics.subscribe('undici:client:connected', count);
  try {
    assert.equal(await p.noToken('/api/runs/none/pause', {}), 403);
    await new Promise((r) => setTimeout(r, 200)); // the unread 403 finishes and its socket would be back in the pool
    assert.equal((await p.get('/api/runs')).status, 200);
  } finally { diagnostics.unsubscribe('undici:client:connected', count); }
  assert.equal(connects, 2);
});
