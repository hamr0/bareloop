// Move a file between two paths that may sit on DIFFERENT filesystems.
// `renameSync` cannot cross a device (EXDEV): a worktree inside the person's own repo can be on /tmp or
// another drive while the spine / output dir stays under ~/.config. EXDEV only falls back to copy + unlink;
// every other error rethrows untouched. Renames inside one directory (atomic tmp -> final writes) don't need this.
import { renameSync, copyFileSync, unlinkSync, writeFileSync, chmodSync, rmSync } from 'node:fs';
import { writeFile, chmod, rename, rm } from 'node:fs/promises';
import { isAbsolute, relative, sep } from 'node:path';

/**
 * @param {string} src
 * @param {string} dst
 * @param {{ rename?: (a: string, b: string) => void }} [deps] test seam: the rename to try first
 * @returns {void}
 */
export function moveFile(src, dst, deps = {}) {
  const rename = deps.rename ?? renameSync;
  try {
    rename(src, dst);
  } catch (e) {
    if (/** @type {NodeJS.ErrnoException} */ (e)?.code !== 'EXDEV') throw e;
    copyFileSync(src, dst);
    unlinkSync(src);
  }
}

/**
 * Does a path that is RELATIVE to a root leave the root? `..` or a `../` start (a file NAMED `..hidden` stays inside: a bare
 * `startsWith('..')` calls it outside), or an absolute path (another drive). The empty path is the root itself and does not leave it.
 * @param {string} rel the result of `path.relative(root, p)`
 * @returns {boolean}
 */
export function relEscapes(rel) {
  return rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel);
}

/**
 * Is `p` inside `root`? The ONE containment rule: not outside by {@link relEscapes}; the root itself is its own answer, `allowRoot`
 * (a caller that needs a file BELOW the root says `false`, one that accepts the root says `true`).
 * @param {string} root @param {string} p
 * @param {{allowRoot: boolean}} o
 * @returns {boolean}
 */
export function isInside(root, p, { allowRoot }) {
  const rel = relative(root, p);
  return rel === '' ? allowRoot : !relEscapes(rel);
}

/**
 * Write `text` to `file` ATOMICALLY: a temp file beside it (`<file>.<pid>.tmp`), mode 0o600 (set again by `chmod`, so a umask never
 * widens it), then a rename over `file`. A reader sees the old file or the whole new one, never half. On a failure the temp file is
 * removed (best effort, it never hides the original error) and the error is rethrown. The ONE spelling of the temp + rename write
 * the config, the learnings ledger, the bridges, the carry memo, the imports list, a schedule and the source record each wrote by hand.
 * @param {string} file @param {string} text
 * @returns {void}
 */
export function writeFileAtomic(file, text) {
  const tmp = `${file}.${process.pid}.tmp`;
  try {
    writeFileSync(tmp, text, { mode: 0o600 });
    chmodSync(tmp, 0o600);
    renameSync(tmp, file);
  } catch (e) {
    try { rmSync(tmp, { force: true }); } catch { /* the original error is the one worth reading */ }
    throw e;
  }
}

/** {@link writeFileAtomic}, for an async caller: same file, same mode, same cleanup. @param {string} file @param {string} text @returns {Promise<void>} */
export async function writeFileAtomicAsync(file, text) {
  const tmp = `${file}.${process.pid}.tmp`;
  try {
    await writeFile(tmp, text, { mode: 0o600 });
    await chmod(tmp, 0o600);
    await rename(tmp, file);
  } catch (e) {
    try { await rm(tmp, { force: true }); } catch { /* the original error is the one worth reading */ }
    throw e;
  }
}
