#!/usr/bin/env node
/**
 * Automated accessibility check of /simulator with axe-core (WCAG 2.1 A and AA
 * rules), one screen at a time: intro, household list, region step (California
 * on, with both questions), household intro, a round before and after confirm,
 * the results screen with Sources open, and each Build Your Own step.
 *
 * Only the simulator itself is checked ([data-sim-root]); the site header and
 * footer belong to the rest of the site. An automated check finds some
 * barriers, not all of them: it does not replace the keyboard test or a
 * screen reader pass.
 *
 * Usage: node simulator/tests/a11y.js http://localhost:3000/simulator
 * Exits 1 when any screen has a violation.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const frontend = path.join(__dirname, '..', '..', 'frontend', 'node_modules');
// Playwright from the environment, or the copy the frontend already installs.
const { chromium } = (() => {
  try {
    return require('playwright');
  } catch {
    return require(path.join(frontend, 'playwright'));
  }
})();
const axeSource = fs.readFileSync(path.join(frontend, 'axe-core', 'axe.min.js'), 'utf8');
const { NewDriver, stubAnalytics } = require('./equality/drivers');

const url = process.argv[2] || 'http://localhost:3000/simulator';
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function main() {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  await stubAnalytics(ctx);
  const page = await ctx.newPage();
  const d = new NewDriver(page, url);
  const results = [];

  async function scan(screen) {
    await d.settle();
    await page.mouse.move(0, 0);
    await page.evaluate(axeSource);
    const res = await page.evaluate((tags) => window.axe.run(document.querySelector('[data-sim-root]'), { runOnly: { type: 'tag', values: tags } }), TAGS);
    const violations = res.violations.map((v) => ({
      rule: v.id,
      impact: v.impact,
      help: v.help,
      criteria: v.tags.filter((t) => /^wcag\d{3,}$/.test(t)).map((t) => t.replace('wcag', '').split('').join('.')),
      count: v.nodes.length,
      examples: v.nodes.slice(0, 3).map((n) => ({ target: n.target.join(' '), summary: (n.failureSummary || '').replace(/\s+/g, ' ').slice(0, 260) })),
    }));
    results.push({ screen, passes: res.passes.length, violations });
    console.log(`${violations.length ? 'FAIL' : 'ok  '} ${screen}: ${res.passes.length} rules passed, ${violations.length} violated`);
    for (const v of violations) {
      console.log(`       ${v.rule} (${v.impact}; WCAG ${v.criteria.join(', ') || 'n/a'}): ${v.help} — ${v.count} element(s)`);
      for (const e of v.examples) console.log(`         ${e.target}\n           ${e.summary}`);
    }
  }

  await d.open();
  await scan('intro');
  await d.begin();
  await scan('household list');

  // The Ramirez family, California on: both region questions are on screen.
  await d.selectHousehold('The Ramirez Family — Mixed-Status Family');
  await d.toggleCA();
  await d.answer('Children only — parents did not apply');
  await scan('region step (California on, Medi-Cal and CalWORKs questions)');
  await d.selectRegion('Bay Area');
  await d.expandBreakdown();
  await scan('household intro (breakdown open)');
  await d.beginRounds();

  let scannedRound = false;
  let scannedPlain = false;
  for (let r = 0; r < 12; r++) {
    if (await d.atResults()) break;
    const groups = await page.locator('[role="radiogroup"]').count();
    if (groups && !scannedRound) {
      await d.openProgramInfo();
      await scan(`round ${r + 1} (tradeoff options, before confirm)`);
      await d.pickOptions(() => 0);
      await page.locator('[data-sim="round"] button', { hasText: /^Confirm/ }).first().click();
      await page.waitForSelector('[data-sim="what-changed"]');
      await scan(`round ${r + 1} (after confirm, options locked)`);
      await page.locator('[data-sim="round"] button', { hasText: 'Next policy round' }).first().click();
      scannedRound = true;
      continue;
    }
    if (!groups && !scannedPlain) {
      await scan(`round ${r + 1} (no tradeoff)`);
      scannedPlain = true;
    }
    await d.pickOptions(() => 0);
    await d.confirmAndNext();
  }
  await d.openSources();
  await scan('results (Sources open)');

  // Build Your Own appears after one finished simulation.
  await d.restart();
  await d.openBuilder();
  await d.builderSet({ adults: 2, children: 2, income: 2000, status: 'citizen' });
  await page.locator('[role="group"]', { hasText: 'How many adults are age 65 or older?' }).locator('button', { hasText: /^1$/ }).click();
  for (let step = 1; step <= 5; step++) {
    const title = await d.builderTitle();
    await scan(`Build Your Own step ${step} (${title.replace(/\s*BETA$/, '').trim()})`);
    if (/Review and start/.test(title)) break;
    await d.builderNext();
  }

  await browser.close();
  const failed = results.filter((r) => r.violations.length);
  console.log(`\n${results.length} screens checked with axe-core (${TAGS.join(', ')}); ${failed.length} with violations`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => {
  console.error('FAIL', e.message);
  process.exit(1);
});
