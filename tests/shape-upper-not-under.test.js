import { test } from 'node:test';
import assert from 'node:assert/strict';
import { upper } from '../src/shaperows.js';

test('upper: "not under N+1" and "no fewer than N+1" are not "under N+1" (one reader, underNumbers)', () => {
  assert.equal(upper(4, 'items', 'not under 5 items'), 'at most 4 items');
  assert.equal(upper(4, 'items', 'no fewer than 5 items'), 'at most 4 items');
  assert.equal(upper(4, 'items', 'not below 5 items'), 'at most 4 items');
});

test('upper: "under N+1" and "fewer than N+1" still read as "under N+1"', () => {
  assert.equal(upper(4, 'items', 'under 5 items'), 'under 5 items');
  assert.equal(upper(4, 'items', 'fewer than 5 items'), 'under 5 items');
  assert.equal(upper(4, 'items', 'at most 4 items'), 'at most 4 items');
});
