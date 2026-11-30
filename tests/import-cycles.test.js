// F403: src/ has no static-import cycle at all (docs/product/ITEM33-BUILD.md addendum 2026-11-26). Same finder as tests/import-cycle-replay.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');

function jsFiles(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...jsFiles(p));
    else if (p.endsWith('.js')) out.push(p);
  }
  return out;
}

// types=true also reads JSDoc `import('./x.js').T` (typedefs, @param, @returns), comments included.
function importGraph(files, types = false) {
  const g = new Map();
  for (const f of files) {
    const t = fs.readFileSync(f, 'utf8');
    const deps = new Set();
    if (types) for (const m of t.matchAll(/\bimport\(\s*['"](\.[^'"]+)['"]\s*\)/g)) deps.add(path.resolve(path.dirname(f), m[1]));
    for (const m of t.matchAll(/^\s*(?:import|export)\s[^'"]*?from\s*['"](\.[^'"]+)['"]|^\s*import\s*['"](\.[^'"]+)['"]/gm)) {
      deps.add(path.resolve(path.dirname(f), m[1] ?? m[2]));
    }
    g.set(f, [...deps]);
  }
  return g;
}

function cyclesOf(g) {
  const cycles = [];
  const state = new Map();
  const stack = [];
  const dfs = (n) => {
    state.set(n, 1);
    stack.push(n);
    for (const d of g.get(n) ?? []) {
      if (!g.has(d)) continue;
      if (state.get(d) === 1) cycles.push(stack.slice(stack.indexOf(d)).map((x) => path.relative(SRC, x)));
      else if (!state.get(d)) dfs(d);
    }
    stack.pop();
    state.set(n, 2);
  };
  for (const f of g.keys()) if (!state.get(f)) dfs(f);
  return cycles;
}

test('the cycle finder can see a cycle (a two-file cycle in a made-up graph)', () => {
  const g = new Map([[path.join(SRC, 'a.js'), [path.join(SRC, 'b.js')]], [path.join(SRC, 'b.js'), [path.join(SRC, 'a.js')]]]);
  assert.equal(cyclesOf(g).length, 1);
});

test('src/ holds no static-import cycle', () => {
  const found = cyclesOf(importGraph(jsFiles(SRC))).map((c) => c.join(' -> '));
  assert.deepEqual(found, []);
});

test('src/ holds no loop in the type graph either (runtime edges plus JSDoc import() types)', () => {
  const found = cyclesOf(importGraph(jsFiles(SRC), true)).map((c) => c.join(' -> '));
  assert.deepEqual(found, []);
});

test('the type-graph finder fails on a planted type-only loop', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyc-'));
  try {
    const a = path.join(dir, 'a.js');
    const b = path.join(dir, 'b.js');
    fs.writeFileSync(a, "import { x } from './b.js';\nexport const y = x;\n");
    fs.writeFileSync(b, "/** @typedef {import('./a.js').T} T */\nexport const x = 1;\n");
    assert.equal(cyclesOf(importGraph([a, b])).length, 0, 'runtime graph sees no loop');
    assert.equal(cyclesOf(importGraph([a, b], true)).length, 1, 'type graph sees the loop');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
