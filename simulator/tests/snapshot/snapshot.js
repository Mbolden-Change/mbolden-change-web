#!/usr/bin/env node
/**
 * Snapshot test for the Safety Net Simulator.
 *
 * Plays every required path through the website's /simulator and compares
 * what it shows with the recorded snapshot in simulator/tests/snapshot/recorded/:
 * household cards, the numbers on each screen, round metrics, the
 * after-confirm panel, tradeoff group counts, results metrics, Sources numbers
 * and each screen's visible text. Any difference fails.
 *
 * Every run also checks the page against itself: the after-confirm panel must
 * equal the next screen, the cut stamp must not move on confirm, the Download
 * Summary window must show the screen's expense total and starting score, and
 * the page must log no console errors.
 *
 * Usage (from the repo root, with the site running):
 *   node simulator/tests/snapshot/snapshot.js --url http://localhost:3000/simulator
 *   node simulator/tests/snapshot/snapshot.js --url ... --motion on
 *   options: --workers 6  --only <substring>
 *            --motion reduce|on (default reduce; "on" waits for counting numbers to settle)
 *            --out <dir> (report.json on failure; default simulator/tests/snapshot/out)
 *            --dir <dir> (the snapshot folder; default simulator/tests/snapshot/recorded)
 *
 * Recording (only with Minh's approval of the changed numbers and text; see
 * simulator/README.md). Never re-record to make a failing check pass.
 *   node simulator/tests/snapshot/snapshot.js --record --replace --url ...
 */
'use strict';

const fs = require('fs');
const path = require('path');
// Playwright from the environment, or the copy the frontend already installs.
const { chromium } = (() => {
  try {
    return require('playwright');
  } catch {
    return require(path.join(__dirname, '..', '..', '..', 'frontend', 'node_modules', 'playwright'));
  }
})();
const { NewDriver, stubAnalytics } = require('../equality/drivers');
const { buildPaths } = require('../equality/paths');

const args = process.argv.slice(2);
const arg = (k, d) => {
  const i = args.indexOf('--' + k);
  return i >= 0 ? args[i + 1] : d;
};
const URL = arg('url', 'http://localhost:3000/simulator');
const WORKERS = Number(arg('workers', 6));
const ONLY = arg('only', null);
const RECORD = args.includes('--record');
const REPLACE = args.includes('--replace');
const MOTION = arg('motion', 'reduce');
const OUT = path.resolve(arg('out', path.join(__dirname, 'out')));
// --dir records to, or checks against, another folder (for comparing two builds without touching the snapshot).
const DIR = path.resolve(arg('dir', path.join(__dirname, 'recorded')));

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Screen text as lines, without the results screen's generation date. */
function textLines(text) {
  return text
    .replace(/Generated:? [A-Z][a-z]+ \d{1,2}, \d{4}/g, 'Generated <date>')
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/**
 * Plays one path and returns { steps, problems }. steps is the ordered list of
 * everything captured: { at, value } for numbers and metrics, { at, text } for
 * screen text. problems are internal consistency failures and errors.
 */
async function runPath(pathDef, web) {
  const steps = [];
  const problems = [];
  const at = [];
  try {
    await playPath(pathDef, web, steps, problems, at);
  } catch (e) {
    problems.push({ where: 'error at ' + (at.join(' > ') || 'start'), error: String(e.message).split('\n').slice(0, 3).join(' | ') });
  }
  return { steps, problems };
}

async function playPath(pathDef, web, steps, problems, at) {
  const capture = async (where, extractor) => {
    const value = await extractor(web);
    steps.push({ at: [...at, where].join(' > '), value });
    return value;
  };
  const copy = async (where, opts) => {
    steps.push({ at: [...at, where].join(' > '), text: textLines(await web.text(opts)) });
  };

  await web.open();
  at.push('intro');
  await capture('numbers', (d) => d.numbers());
  await copy('text');
  await web.begin();
  at.pop();

  // The builder only appears after one finished simulation.
  if (pathDef.builder) {
    await playPreset({ household: 'Maria — Single Mother', region: 'National Average' }, web);
    await web.restart();
  }

  at.push('households');
  await capture('cards', (d) => d.householdCards());
  await capture('numbers', (d) => d.numbers());
  await copy('text');
  at.pop();

  if (pathDef.builder) {
    await web.openBuilder();
    await web.builderSet(pathDef.builder);
    for (let step = 1; step <= 6; step++) {
      at.push('builder step ' + step);
      const title = await web.builderTitle();
      if (pathDef.builder.region && /Where does this family live/.test(title)) await web.builderRegion(pathDef.builder.region);
      await capture('numbers', (d) => d.numbers());
      await copy('text');
      at.pop();
      if (/Review and start/.test(title) || /About this household/.test(title)) break;
      await web.builderNext();
    }
    if (pathDef.expectGate) return;
    await web.builderNext(); // Start Simulation
  } else {
    await web.selectHousehold(pathDef.household);
    at.push('region');
    if (pathDef.ca) {
      await web.toggleCA();
      for (const a of pathDef.answers || []) await web.answer(a);
    }
    await capture('numbers', (d) => d.numbers());
    await copy('text');
    at.pop();
    await web.selectRegion(pathDef.region);
  }

  at.push('household intro');
  await web.expandBreakdown();
  await capture('numbers', (d) => d.numbers());
  await copy('text');
  await web.beginRounds();
  at.pop();

  let pendingAfter = null;
  let wentBack = false;
  let lastMetrics = null;
  for (let r = 0; r < 12; r++) {
    if (await web.atResults()) break;
    at.push(`round ${r + 1}`);
    const metrics = await capture('metrics', (d) => d.roundMetrics());
    lastMetrics = metrics;
    if (pendingAfter) checkAfter(pendingAfter, metrics, problems, at);
    // "Previous round" paths: from round 3, go back once, then play on.
    if (pathDef.goBack && r === 2 && !wentBack) {
      wentBack = true;
      pendingAfter = null;
      await web.previousRound();
      at.pop();
      r -= 2;
      continue;
    }
    await web.openProgramInfo();
    await capture('numbers', (d) => d.numbers({ hideOptions: true }));
    const pick = pathDef.pattern === 'first' ? () => 0 : pathDef.pattern === 'last' ? (g, n) => n - 1 : r % 2 === 0 ? () => 0 : (g, n) => n - 1;
    await capture('tradeoff groups', (d) => d.pickOptions(pick));
    await copy('text');
    const after = await capture('after-confirm panel', (d) => d.confirmAndNext());
    pendingAfter = after ? { after, cutBefore: metrics.cut, round: r + 1 } : null;
    at.pop();
  }

  at.push('results');
  const results = await capture('metrics', (d) => d.resultsMetrics());
  if (pendingAfter) checkAfter(pendingAfter, { stability: results.final }, problems, at);
  await web.openSources();
  await capture('numbers', (d) => d.numbers());
  await copy('text');
  if (pathDef.summary) {
    // Download Summary must show the screen's own figures.
    const summary = await capture('summary window', (d) => d.readSummary());
    const want = { startingStability: results.chart[0], expenses: [lastMetrics.expenses], finalStability: results.final + '%' };
    const got = { startingStability: summary.startingStability, expenses: summary.expenses, finalStability: summary.finalStability };
    if (!same(want, got)) problems.push({ where: `${at.join(' > ')} > summary window against the screen`, expected: want, actual: got });
  }
  at.pop();
}

/** The after-confirm panel must show exactly the next screen's numbers, and the cut stamp must not move. */
function checkAfter({ after, cutBefore, round }, next, problems, at) {
  const want = { stability: next.stability + '%' };
  const got = { stability: after.stability };
  if (next.support) {
    want.support = next.support;
    got.support = after.support;
    const [kind, amt] = (next.balance || '').split(' ');
    want.balance = (kind === 'Shortfall' ? '−' : '+') + amt;
    got.balance = after.balance;
  }
  if (!same(want, got)) problems.push({ where: `${at.join(' > ')} > after-confirm panel of round ${round}`, expected: want, actual: got });
  if (cutBefore && after.cutAfterConfirm && after.cutAfterConfirm !== cutBefore.replace(/\s+/g, '')) {
    problems.push({ where: `round ${round} > cut stamp after confirm`, expected: cutBefore, actual: after.cutAfterConfirm });
  }
}

/** A short preset run used to unlock Build Your Own. */
async function playPreset(p, web) {
  await web.selectHousehold(p.household);
  await web.selectRegion(p.region);
  await web.beginRounds();
  for (let r = 0; r < 12; r++) {
    if (await web.atResults()) break;
    await web.pickOptions(() => 0);
    await web.confirmAndNext();
  }
}

// ─── Snapshot files ─────────────────────────────────────────────────────────
// One file per household group. Screen text that many paths share is stored
// once per file under "texts" and referenced by key, so a copy change shows as
// one small diff. Keys are "<screen> #n", numbered in order of first appearance.

const FILES = [
  ['maria', /^Maria/],
  ['james-dorothy', /^James & Dorothy/],
  ['johnsons', /^The Johnsons/],
  ['ramirez', /^The Ramirez Family/],
  ['chen', /^The Chen Family/],
  ['carters', /^The Carters/],
  ['build-your-own', /^Build Your Own/],
];
const fileFor = (p) => (p.goBack ? 'previous-round' : FILES.find(([, re]) => re.test(p.id))[0]);

/** Turns played paths (in path-list order) into the snapshot files' contents. */
function toFiles(paths, played) {
  const files = {};
  for (const p of paths) {
    const f = (files[fileFor(p)] ||= { texts: {}, paths: {}, _keys: new Map(), _count: {} });
    f.paths[p.id] = played[p.id].steps.map((s) => {
      if (!('text' in s)) return s;
      const body = s.text.join('\n');
      const where = s.at.replace(/ > text$/, '');
      let key = f._keys.get(where + '\n' + body);
      if (!key) {
        key = `${where} #${(f._count[where] = (f._count[where] || 0) + 1)}`;
        f._keys.set(where + '\n' + body, key);
        f.texts[key] = s.text;
      }
      return { at: s.at, text: key };
    });
  }
  for (const f of Object.values(files)) {
    delete f._keys;
    delete f._count;
  }
  return files;
}

/** Readable, stable JSON: one captured step per line, one line of screen text per line. */
function render(file) {
  const out = ['{', '  "texts": {'];
  const tk = Object.keys(file.texts);
  tk.forEach((k, i) => {
    out.push(`    ${JSON.stringify(k)}: [`);
    file.texts[k].forEach((l, j, a) => out.push(`      ${JSON.stringify(l)}${j < a.length - 1 ? ',' : ''}`));
    out.push(`    ]${i < tk.length - 1 ? ',' : ''}`);
  });
  out.push('  },', '  "paths": {');
  const pk = Object.keys(file.paths);
  pk.forEach((k, i) => {
    out.push(`    ${JSON.stringify(k)}: [`);
    file.paths[k].forEach((s, j, a) => out.push(`      ${JSON.stringify(s)}${j < a.length - 1 ? ',' : ''}`));
    out.push(`    ]${i < pk.length - 1 ? ',' : ''}`);
  });
  out.push('  }', '}');
  return out.join('\n') + '\n';
}

function loadRecorded() {
  const expected = {};
  if (!fs.existsSync(DIR)) return expected;
  for (const name of fs.readdirSync(DIR).filter((f) => f.endsWith('.json'))) {
    const file = JSON.parse(fs.readFileSync(path.join(DIR, name), 'utf8'));
    for (const [id, steps] of Object.entries(file.paths)) {
      expected[id] = steps.map((s) => ('text' in s ? { at: s.at, text: file.texts[s.text] } : s));
    }
  }
  return expected;
}

/** Differences between a recorded path and a fresh run of it. */
function comparePath(expected, actual) {
  const diffs = [];
  const n = Math.max(expected.length, actual.length);
  for (let i = 0; i < n; i++) {
    const e = expected[i], a = actual[i];
    if (!e || !a || e.at !== a.at) {
      diffs.push({ where: (e || a).at, expected: e ? `step "${e.at}"` : 'no further steps', actual: a ? `step "${a.at}"` : 'no further steps' });
      break; // the paths have diverged; later steps would not line up
    }
    if ('text' in e) {
      if (same(e.text, a.text)) continue;
      const removed = e.text.filter((l) => !a.text.includes(l));
      const added = a.text.filter((l) => !e.text.includes(l));
      diffs.push(removed.length || added.length ? { where: e.at, expected: removed, actual: added } : { where: e.at + ' (same lines, different order)', expected: e.text, actual: a.text });
    } else if (!same(e.value, a.value)) {
      // For lists of numbers, show only the values that changed.
      if (Array.isArray(e.value) && Array.isArray(a.value) && e.value.every((x) => typeof x === 'string') && a.value.every((x) => typeof x === 'string')) {
        diffs.push({ where: e.at, expected: e.value.filter((x) => !a.value.includes(x)), actual: a.value.filter((x) => !e.value.includes(x)) });
      } else diffs.push({ where: e.at, expected: e.value, actual: a.value });
    }
  }
  return diffs;
}

async function main() {
  const all = buildPaths();
  const paths = ONLY ? all.filter((p) => p.id.includes(ONLY)) : all;
  if (RECORD) {
    if (ONLY) throw new Error('--record always records every path; drop --only');
    if (MOTION !== 'reduce') throw new Error('record with --motion reduce, then check in both motion modes');
    const have = fs.existsSync(DIR) && fs.readdirSync(DIR).some((f) => f.endsWith('.json'));
    if (have && !REPLACE) {
      throw new Error(
        'a snapshot is already recorded. Re-recording needs a before-and-after table of every changed value in the PR and ' +
          "Minh's approval of those numbers (simulator/README.md). Never re-record to make a failing check pass. With her approval, add --replace.",
      );
    }
  }
  const expected = RECORD ? {} : loadRecorded();
  if (!RECORD && !Object.keys(expected).length) throw new Error(`no recorded snapshot in ${DIR}`);
  console.log(`${RECORD ? 'record' : 'check'}: ${paths.length} paths, ${WORKERS} workers, motion ${MOTION}\nwebsite: ${URL}\n`);

  const browser = await chromium.launch();
  const played = {};
  const failures = [];
  const consoleErrors = [];
  let next = 0;
  let done = 0;
  const t0 = Date.now();

  async function worker() {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: MOTION === 'on' ? 'no-preference' : 'reduce' });
    // Test runs shouldn't count as site visits.
    await stubAnalytics(ctx);
    const page = await ctx.newPage();
    let current = null;
    page.on('pageerror', (e) => consoleErrors.push({ path: current, error: String(e.message) }));
    page.on('console', (m) => m.type() === 'error' && consoleErrors.push({ path: current, error: m.text() }));
    const web = new NewDriver(page, URL);
    while (next < paths.length) {
      const p = paths[next++];
      current = p.id;
      const run = await runPath(p, web);
      played[p.id] = run;
      const diffs = [...run.problems];
      if (!RECORD) {
        if (!expected[p.id]) diffs.push({ where: 'snapshot', expected: 'a recorded path', actual: 'this path is not in the snapshot' });
        else diffs.push(...comparePath(expected[p.id], run.steps));
      }
      if (diffs.length) failures.push({ path: p.id, diffs });
      process.stdout.write(`[${++done}/${paths.length}] ${diffs.length ? 'DIFF' : 'ok  '} ${p.id}${diffs.length ? '  (' + diffs.length + ')' : ''}\n`);
    }
    await ctx.close();
  }

  await Promise.all(Array.from({ length: Math.min(WORKERS, paths.length) }, () => worker()));
  await browser.close();

  if (!RECORD && !ONLY) {
    const ids = new Set(paths.map((p) => p.id));
    for (const id of Object.keys(expected)) if (!ids.has(id)) failures.push({ path: id, diffs: [{ where: 'snapshot', expected: 'this recorded path to be played', actual: 'it is no longer in the path list' }] });
  }
  failures.sort((a, b) => all.findIndex((p) => p.id === a.path) - all.findIndex((p) => p.id === b.path));
  const totalDiffs = failures.reduce((s, f) => s + f.diffs.length, 0);
  const errors = [...new Map(consoleErrors.map((e) => [e.error, e])).values()];
  const seconds = Math.round((Date.now() - t0) / 1000);

  const show = (v) => (typeof v === 'string' ? v : JSON.stringify(v));
  if (failures.length) {
    console.log('\nDifferences:');
    for (const f of failures.slice(0, 40)) {
      console.log(`\n  path:     ${f.path}`);
      for (const d of f.diffs.slice(0, 8)) {
        console.log(`  screen:   ${d.where}`);
        if (d.error) console.log(`  error:    ${d.error}`);
        else console.log(`  expected: ${show(d.expected)}\n  actual:   ${show(d.actual)}`);
      }
      if (f.diffs.length > 8) console.log(`  ... and ${f.diffs.length - 8} more in this path`);
    }
    if (failures.length > 40) console.log(`\n  ... and ${failures.length - 40} more paths (full list in the report)`);
  }
  if (errors.length) {
    console.log('\nConsole errors:');
    for (const e of errors.slice(0, 20)) console.log(`  ${e.path}: ${e.error}`);
  }
  if (failures.length || errors.length) {
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ mode: RECORD ? 'record' : 'check', motion: MOTION, paths: paths.length, differences: totalDiffs, failures, consoleErrors: errors }, null, 2));
    console.log(`\nfull report: ${path.join(OUT, 'report.json')}`);
  }

  console.log(`\n${paths.length} paths, ${totalDiffs} differences, ${errors.length} console errors (motion ${MOTION}, ${seconds}s)`);
  if (totalDiffs || errors.length) {
    if (RECORD) console.log('Nothing recorded: the run must be clean first.');
    else console.log('Do not re-record the snapshot to make this pass. See simulator/README.md.');
    process.exit(1);
  }
  if (RECORD) {
    fs.mkdirSync(DIR, { recursive: true });
    for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json'))) fs.unlinkSync(path.join(DIR, f));
    const files = toFiles(paths, played);
    for (const [name, file] of Object.entries(files)) fs.writeFileSync(path.join(DIR, name + '.json'), render(file));
    console.log(`recorded ${Object.keys(files).length} files in ${DIR}`);
  }
}

main().catch((e) => {
  console.error(String(e.message || e));
  process.exit(2);
});
