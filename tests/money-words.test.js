// B2 (2026-11-30 cleanup, ruling A / Q1): one spelling of a person-facing dollar amount (`panelMoney2`: 2 decimals from a cent up,
// 4 under a cent, a nonzero amount never reads as $0.00) and one `≥` prefix (`atLeastMoney`). The engine-run line is in
// tests/spine-corrupt-readout.test.js (B2 case).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { atLeastMoney, panelMoney2 } from '../src/refusalwords.js';
import { monthlyRefusalText } from '../src/monthly.js';

test('B2 atLeastMoney is panelMoney2 with the floor sign only when the figure is a floor', () => {
  for (const n of [0, 0.004, 0.01, 1.2345, 291.17, null, undefined]) {
    assert.equal(atLeastMoney(n, true), panelMoney2(n));
    assert.equal(atLeastMoney(n, undefined), panelMoney2(n));
    assert.equal(atLeastMoney(n, false), `≥${panelMoney2(n)}`);
  }
  assert.equal(atLeastMoney(1.2345, false), '≥$1.23');
});

test('B2 the monthly refusal never shows a nonzero amount as $0.00', () => {
  assert.equal(monthlyRefusalText(/** @type {any} */ ({ ok: false, leftUsd: 0.004, heldRuns: 1, heldUsd: 0.0031 })), 'Max $0.0040 (monthly limit, $0.0031 held by a run in progress)');
  assert.equal(monthlyRefusalText(/** @type {any} */ ({ ok: false, leftUsd: 1.2345, heldRuns: 0, heldUsd: 0 })), 'Max $1.23 (monthly limit)');
});

test('B2 guard: the person-facing money sites hand-write no `$` + toFixed', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
  for (const f of ['userrun.js', 'monthly.js', 'selection.js']) {
    const bad = readFileSync(join(root, f), 'utf8').split('\n').filter((l) => /\$\$\{[^}]*toFixed\((2|4)\)/.test(l));
    assert.deepEqual(bad, [], f);
  }
});
