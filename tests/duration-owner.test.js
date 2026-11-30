// B6 (2026-11-30 cleanup, ruling A): one spelling of a span of time (`duration`, src/replay.js) and one of minutes (`minutes`). The panel kept
// a twin that printed `-1.0s` for a negative gap and `0.0s` for none; it now calls the owner, which says `unknown` for both.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { duration, minutes } from '../src/replay.js';

/** the panel's old twin, kept here as the oracle @param {number} ms */
function oldPanelDuration(ms) {
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1)}s`;
  let m = Math.floor(s / 60);
  let rem = Math.round(s - m * 60);
  if (rem === 60) { m += 1; rem = 0; }
  return `${m}m${String(rem).padStart(2, '0')}s`;
}

test('B6 duration: unknown for null and negative, the old text for every non-negative number', () => {
  assert.equal(duration(null), 'unknown');
  assert.equal(duration(-5), 'unknown');
  assert.equal(oldPanelDuration(-5), '-0.0s', 'the old panel twin read a negative gap as a time');
  assert.equal(oldPanelDuration(/** @type {any} */ (null)), '0.0s', 'and no reading as zero');
  assert.equal(duration(0), '0.0s');
  assert.equal(duration(59_999), '60.0s');
  assert.equal(duration(60_000), '1m00s');
  assert.equal(duration(119_500), '2m00s');
  for (const ms of [0, 1, 999, 12_345, 59_949, 59_950, 59_999, 60_000, 61_499, 61_500, 119_499, 119_500, 3_599_999, 3_600_000, 86_400_000]) assert.equal(duration(ms), oldPanelDuration(ms), String(ms));
});

test('B6 minutes is (ms / 60000).toFixed(1), byte for byte, at every old site', () => {
  for (const ms of [0, 1, 29_999, 30_000, 45_000, 60_000, 90_000, 119_999, 1_800_000, 123_456_789]) {
    assert.equal(minutes(ms), (ms / 60000).toFixed(1));
    assert.equal(minutes(ms), (ms / 60_000).toFixed(1));
  }
});

test('B6 guard: the panel has no duration twin, and no src file spells (ms / 60000).toFixed(1) but replay.js (and refusalwords.js, the leaf table, which cannot import it)', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const walk = (/** @type {string} */ d, /** @type {string[]} */ out = []) => { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) walk(p, out); else if (/\.m?js$/.test(p)) out.push(p); } return out; };
  const files = walk(join(root, 'src'));
  assert.ok(!/function formatDurationMs/.test(readFileSync(join(root, 'src/panel/server.js'), 'utf8')));
  const hits = files.filter((f) => !/src\/(replay|refusalwords)\.js$/.test(f) && /\/ ?60_?000\)\.toFixed\(1\)/.test(readFileSync(f, 'utf8'))).map((f) => relative(root, f));
  assert.deepEqual(hits, []);
});
