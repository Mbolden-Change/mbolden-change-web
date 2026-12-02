/**
 * The three engine files come from the Benefits Engine and are never edited by
 * hand. This checks they are the files that were delivered.
 * Run: node simulator/tests/engine-files.test.js  (from the repo root)
 *
 * A parameter refresh replaces these files on purpose: update the hashes here
 * in the same change (see simulator/README.md).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, '..', '..');
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, p))).digest('hex');
let failed = 0;
function check(name, ok, detail) {
  console.log((ok ? '  ok  ' : 'FAIL  ') + name + (ok || !detail ? '' : '\n      ' + detail));
  if (!ok) failed++;
}

const ENGINE = 'frontend/lib/simulator/engine/';
const HASHES = {
  [ENGINE + 'engine.js']: '58f118d473578ba2abf92917e9598b3d4a85afa4da316a74de31e78df8f7d5ad',
  [ENGINE + 'parameters.json']: '523ce9bd8651ba63abf7e37d8e8dcc5740edfb12849eceec7eb94fe3309aca7a',
  [ENGINE + 'caleitc-table-2025.json']: '90dedbc51a9726fef186e13a416c6b7b670de32e20032aeacc3e85fb893e9482',
};
for (const [p, h] of Object.entries(HASHES)) {
  const got = sha(p);
  check(`${p} sha256`, got === h, `expected ${h}, got ${got}`);
}

console.log(failed ? `\n${failed} failed` : `\nall ${Object.keys(HASHES).length} checks passed`);
if (failed) process.exit(1);
