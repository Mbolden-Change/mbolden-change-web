#!/usr/bin/env node
/**
 * Keyboard-only play-through of /simulator: Tab to each control and press
 * Enter or Space; no mouse. Plays Maria (National Average) and the Ramirez
 * family (California on, Bay Area) to the results screen, then Start over.
 *
 * Along the way it checks that:
 *  - after every screen change, and after "Previous round", focus is on the
 *    new screen's heading;
 *  - each tradeoff group is one tab stop, the arrow keys move and select, and
 *    Space selects;
 *  - after a round is confirmed its options are marked aria-disabled.
 *
 * Usage: node simulator/tests/keyboard.js http://localhost:3000/simulator
 */
'use strict';
// Playwright from the environment, or the copy the frontend already installs.
const { chromium } = (() => {
  try {
    return require('playwright');
  } catch {
    return require(require('path').join(__dirname, '..', '..', 'frontend', 'node_modules', 'playwright'));
  }
})();

const { stubAnalytics } = require('./equality/drivers');

const url = process.argv[2] || 'http://localhost:3000/simulator';

async function tabTo(page, describe, test, key = 'Enter') {
  for (let i = 0; i < 400; i++) {
    await page.keyboard.press('Tab');
    const ok = await page.evaluate(test);
    if (ok) {
      await page.keyboard.press(key);
      await page.waitForTimeout(120);
      return;
    }
  }
  throw new Error('could not reach by keyboard: ' + describe);
}

const focused = (re) => new Function(`const e = document.activeElement; return !!e && ${re};`);

const checks = { headings: 0, arrowGroups: 0, locked: 0, previous: 0 };

/** After a screen change, focus must be on the simulator's heading. */
async function expectHeadingFocus(page, where) {
  await page.waitForTimeout(150);
  const got = await page.evaluate(() => {
    const h = document.querySelector('[data-sim-root] h1');
    const a = document.activeElement;
    return { ok: !!h && a === h, heading: h ? h.innerText.trim() : null, active: a ? `${a.tagName} "${(a.innerText || '').trim().slice(0, 40)}"` : null };
  });
  if (!got.ok) throw new Error(`${where}: focus should be on the heading "${got.heading}" but is on ${got.active}`);
  checks.headings++;
}

/** State of the options in tradeoff group `g`. */
const groupState = (page, g) =>
  page.evaluate((g) => {
    const group = document.querySelectorAll('[role="radiogroup"]')[g];
    const opts = [...group.querySelectorAll('[role="radio"]')];
    return {
      count: opts.length,
      tabStops: opts.filter((o) => o.tabIndex === 0).length,
      focused: opts.indexOf(document.activeElement),
      checked: opts.findIndex((o) => o.getAttribute('aria-checked') === 'true'),
      disabled: opts.filter((o) => o.getAttribute('aria-disabled') === 'true').length,
    };
  }, g);

/** One tab stop; arrow keys move and select (and wrap); Space selects. Leaves the first option selected. */
async function checkArrowKeys(page, g, where) {
  const fail = (msg, st) => {
    throw new Error(`${where}: ${msg} (${JSON.stringify(st)})`);
  };
  let st = await groupState(page, g);
  if (st.tabStops !== 1) fail('the group should have exactly one tab stop', st);
  if (st.focused !== 0 || st.checked !== 0) fail('Tab should land on the first option and Space should select it', st);
  await page.keyboard.press('ArrowRight');
  st = await groupState(page, g);
  if (st.focused !== 1 || st.checked !== 1) fail('ArrowRight should move to and select the second option', st);
  if (st.tabStops !== 1) fail('the group should still have one tab stop', st);
  await page.keyboard.press('ArrowUp');
  st = await groupState(page, g);
  if (st.focused !== 0 || st.checked !== 0) fail('ArrowUp should move to and select the first option', st);
  await page.keyboard.press('ArrowLeft');
  st = await groupState(page, g);
  if (st.focused !== st.count - 1 || st.checked !== st.count - 1) fail('ArrowLeft from the first option should wrap to the last', st);
  await page.keyboard.press('ArrowDown');
  st = await groupState(page, g);
  if (st.focused !== 0 || st.checked !== 0) fail('ArrowDown from the last option should wrap to the first', st);
  checks.arrowGroups++;
}

async function playRounds(page, { goBack = false } = {}) {
  let wentBack = false;
  for (let r = 0; r < 12; r++) {
    if (await page.locator('[data-sim="results"]').count()) {
      await expectHeadingFocus(page, 'results screen');
      return r;
    }
    await expectHeadingFocus(page, `round ${r + 1}`);
    // "Previous round" from round 2 returns to round 1, with focus on its heading.
    if (goBack && r === 1 && !wentBack) {
      wentBack = true;
      await tabTo(page, 'Previous round', focused(`/previous round/i.test(e.innerText)`));
      await page.waitForTimeout(150);
      const round = await page.locator('[data-sim="playbar"] [data-sim="round"]').textContent();
      if (!/Round 1 of/.test(round)) throw new Error('Previous round should return to round 1, got: ' + round);
      checks.previous++;
      r = -1;
      continue;
    }
    const groups = await page.locator('[role="radiogroup"]').count();
    if (process.env.DEBUG) console.log('round', r + 1, await page.locator('[data-sim="round"] h1').textContent(), 'groups', groups);
    for (let g = 0; g < groups; g++) {
      // Tab lands on the group's one tab stop and Space selects it; then the arrow keys.
      await tabTo(page, `round ${r + 1} option in group ${g + 1}`, focused(`e.matches('[data-sim="option"]') && e.closest('[role="radiogroup"]') === document.querySelectorAll('[role="radiogroup"]')[${g}]`), ' ');
      await checkArrowKeys(page, g, `round ${r + 1}, group ${g + 1}`);
    }
    if (groups) {
      await tabTo(page, `round ${r + 1} confirm`, focused(`/^confirm/i.test(e.innerText.trim())`));
      for (let g = 0; g < groups; g++) {
        const st = await groupState(page, g);
        if (st.disabled !== st.count) throw new Error(`round ${r + 1}, group ${g + 1}: confirmed options should be aria-disabled (${JSON.stringify(st)})`);
        checks.locked++;
      }
    }
    // "Next policy round" takes focus after confirming; otherwise Tab to it.
    const nextFocused = await page.evaluate(() => document.activeElement.tagName === 'BUTTON' && /next policy round/i.test(document.activeElement.innerText));
    if (nextFocused) await page.keyboard.press('Enter');
    else await tabTo(page, `round ${r + 1} next`, focused(`/next policy round/i.test(e.innerText)`));
    await page.waitForTimeout(150);
  }
  throw new Error('did not reach results');
}

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  // Test runs shouldn't count as site visits.
  await stubAnalytics(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-sim-root][data-ready]');
  const runs = [
    { name: 'Maria — National Average', household: 'Maria', region: 'National Average', ca: false, goBack: true },
    { name: 'Ramirez — California on, Bay Area', household: 'Ramirez', region: 'Bay Area', ca: true },
  ];
  for (const [i, run] of runs.entries()) {
    if (i === 0) await tabTo(page, 'Begin the simulation', focused(`/begin the simulation/i.test(e.innerText)`));
    await expectHeadingFocus(page, 'household list');
    await tabTo(page, run.household + ' card', focused(`e.matches('[data-sim="household-card"]') && e.innerText.includes(${JSON.stringify(run.household)})`));
    await expectHeadingFocus(page, 'region step');
    if (run.ca) {
      await tabTo(page, 'California switch', focused(`e.matches('[data-sim="ca-toggle"]')`), ' ');
      await tabTo(page, 'Medi-Cal answer', focused(`/No one enrolled/.test(e.innerText)`));
    }
    await tabTo(page, run.region, focused(`e.matches('[data-sim="region"]') && e.dataset.name === ${JSON.stringify(run.region)}`));
    await expectHeadingFocus(page, 'household intro');
    await tabTo(page, 'Begin policy rounds', focused(`/begin policy rounds/i.test(e.innerText)`));
    const rounds = await playRounds(page, { goBack: run.goBack });
    await page.waitForFunction(() => !document.querySelector('[data-counting]'));
    const final = await page.locator('[data-sim="final-stability"]').textContent();
    console.log(`ok  ${run.name}: ${rounds} rounds by keyboard, results screen reached (final stability ${final})`);
    await tabTo(page, 'Start over', focused(`e.getAttribute('aria-label') === 'Start over with a new household'`));
  }
  await expectHeadingFocus(page, 'household list after Start over');
  console.log(`ok  focus landed on the heading after ${checks.headings} screen changes, including Previous round (${checks.previous})`);
  console.log(`ok  arrow keys moved and selected in ${checks.arrowGroups} tradeoff groups; ${checks.locked} confirmed groups were aria-disabled`);
  if (!checks.arrowGroups || !checks.locked || !checks.previous) throw new Error('a keyboard check never ran: ' + JSON.stringify(checks));
  await browser.close();
  if (errors.length) {
    console.log('page errors:', errors);
    process.exit(1);
  }
})().catch((e) => {
  console.error('FAIL', e.message);
  process.exit(1);
});
