// fwdloop v0.42.0 M21 am13c item 3 (copy, hamr 2026-12-03): the Rounds table names each action in plain words from ONE table (src/refusalwords.js `actionWords`, keyed by bareloop's own
// tool names); the server hands the words (`actionText`), the page derives none; an unknown (MCP) tool keeps its own name; the file column reads "File". Real fixture run, real page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { actionWords } from '../src/refusalwords.js';
import { TOOL_BY_VERB, toolAction } from '../src/tools.js';
import { getRunAudit } from '../src/panel/server.js';
import { makeAuditGridWorld, RUNID } from './audit-grid-world.mjs';

const PAGE = readFileSync(new URL('../src/panel/index.html', import.meta.url), 'utf8');

test('every tool bareloop grants, as the gate records it, has plain words; an MCP tool keeps its own name', () => {
  for (const tool of Object.values(TOOL_BY_VERB)) {
    const a = /** @type {any} */ (toolAction(tool, { path: '/x/f.js', id: 'k', text: 't', content: 'c', newText: 'n' }, '/x'));
    const words = actionWords(a.args?.tool ?? a.type);
    assert.notEqual(words, a.args?.tool ?? a.type, `${tool} has plain words`);
    assert.match(words, /^[a-z]/);
  }
  assert.equal(actionWords('github_list_issues'), 'github_list_issues');
  assert.equal(actionWords('constructor'), 'constructor', 'an inherited property name is no table row');
});

test('the Rounds rows carry the plain words from the server; a model call has none', () => {
  const world = makeAuditGridWorld();
  const { rows } = getRunAudit(RUNID, { home: world.home });
  const tools = rows.filter((/** @type {any} */ r) => r.kind === 'tool-call');
  assert.ok(tools.length > 0);
  assert.ok(tools.every((/** @type {any} */ r) => typeof r.actionText === 'string' && (r.actionText !== r.action || r.action === 'read')), 'plain words, never the bare type');
  assert.ok(tools.some((/** @type {any} */ r) => r.action === 'read' && r.actionText === 'read'));
  assert.ok(tools.some((/** @type {any} */ r) => r.action === 'read' && r.actionText === 'searched files'), 'a grep is told apart from a read by args.tool');
  assert.ok(rows.filter((/** @type {any} */ r) => r.kind === 'model-call').every((/** @type {any} */ r) => r.actionText === null));
});

test('the page shows the server\'s words and heads the file column "File" in all three Rounds tables', () => {
  assert.match(PAGE, /function auditActionCellHtml\(r\)\{[^}]*r\.actionText/);
  assert.equal((PAGE.match(/<th>Action<\/th><th>File<\/th>/g) ?? []).length, 3);
  assert.equal(PAGE.includes('<th>Path</th>'), false);
});
