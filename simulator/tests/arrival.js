#!/usr/bin/env node
/**
 * Arriving at and leaving /simulator. The simulator's Content-Security-Policy
 * is sent with the /simulator document, so every arrival must load that
 * document, and leaving must load the next page's own document.
 *
 * Checks, with a real browser:
 *  1. From a page of the site, a link to /simulator loads the /simulator
 *     document, and that response carries the content-security-policy header.
 *  2. The same from the search results page, when the simulator is listed there.
 *  3. Any other route change to /simulator (no link) reloads once, and only
 *     once, into the document with the policy.
 *  4. Leaving the simulator loads the next page as a document without the policy.
 *  5. Back and forward still work in both directions.
 *  6. Where Google Analytics is active, one page_view is sent for the arrival.
 *
 * Usage: node simulator/tests/arrival.js http://localhost:3000
 * Analytics are stubbed: nothing this test does is counted as a visit.
 */
'use strict';
const path = require('path');
// Playwright from the environment, or the copy the frontend already installs.
const { chromium } = (() => {
  try {
    return require('playwright');
  } catch {
    return require(path.join(__dirname, '..', '..', 'frontend', 'node_modules', 'playwright'));
  }
})();
const { stubAnalytics } = require('./equality/drivers');

const origin = (process.argv[2] || 'http://localhost:3000').replace(/\/simulator\/?$/, '').replace(/\/$/, '');
const SIM = '/simulator';
// Pages that link to the simulator, tried in order when the start page has no link itself.
// (A link that opens a new tab always loads a document, so only same-tab links are followed here.)
const LINKING_PAGES = ['/resources', '/what-were-tackling'];

let failed = 0;
let step = 'start'; // what the test was waiting for, for the error message
const ok = (name, pass, detail = '') => {
  if (!pass) failed++;
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
};

/** A fresh browser context that records document loads, page views and errors. */
async function session(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', timezoneId: 'America/Los_Angeles' });
  await stubAnalytics(ctx);
  const log = { documents: [], pageViews: [], gtag: false, errors: [] };
  const page = await ctx.newPage();
  page.on('response', (res) => {
    const req = res.request();
    if (req.resourceType() !== 'document' || req.frame() !== page.mainFrame() || res.status() >= 300) return;
    log.documents.push({ path: new URL(res.url()).pathname, csp: res.headers()['content-security-policy'] || null });
  });
  ctx.on('request', (req) => {
    const url = req.url();
    if (/googletagmanager\.com\/gtag\/js/.test(url)) log.gtag = true;
    if (!/google-analytics\.com|analytics\.google\.com/.test(url)) return;
    const body = req.postData() || '';
    const hits = (url + '\n' + body).split(/\r?\n/).filter((line) => /(^|[?&])en=page_view(&|$)/.test(line));
    for (const hit of hits) log.pageViews.push(decodeURIComponent((hit.match(/(?:^|[?&])dl=([^&]*)/) || [])[1] || url.split('?')[0]));
  });
  page.on('pageerror', (e) => log.errors.push(String(e.message)));
  page.on('console', (m) => m.type() === 'error' && log.errors.push(m.text().slice(0, 200)));
  return { ctx, page, log };
}

/** Waits until the address bar shows `pathname`, whether or not a document was loaded to get there. */
const atPath = (page, pathname) => (step = `waiting for the address ${pathname}`) && page.waitForFunction((want) => window.location.pathname.replace(/\/$/, '') === want.replace(/\/$/, ''), pathname, { timeout: 30000 });
const simulatorReady = (page) => (step = 'waiting for the simulator to be ready') && page.waitForSelector('[data-sim-root][data-ready]', { timeout: 30000 });
const simDocs = (log) => log.documents.filter((d) => d.path.replace(/\/$/, '') === SIM);
const simLink = (page) => page.locator(`a[href="${SIM}"]:not([target="_blank"]):visible, a[href="${origin}${SIM}"]:not([target="_blank"]):visible`).first();

async function main() {
  const browser = await chromium.launch();

  // 1. Start on the home page and reach the simulator through a link in the page.
  {
    const { ctx, page, log } = await session(browser);
    await page.goto(origin + '/', { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    let from = '/';
    if (!(await simLink(page).count())) {
      // The home page has no link to the simulator: move within the site (no document load) to a page that has one.
      for (const p of LINKING_PAGES) {
        const nav = page.locator(`a[href="${p}"]:visible`).first();
        if (!(await nav.count())) continue;
        await nav.click();
        await atPath(page, p);
        await page.waitForSelector(`a[href="${SIM}"]`, { timeout: 20000 }).catch(() => {});
        if (await simLink(page).count()) {
          from = `/ then ${p} (moved there without a document load: ${!log.documents.some((d) => d.path === p)})`;
          break;
        }
      }
    }
    const link = simLink(page);
    if (!(await link.count())) {
      ok('a page reachable from the home page links to the simulator', false, 'no link found; update LINKING_PAGES');
    } else {
      const viewsBefore = log.pageViews.length;
      await link.scrollIntoViewIfNeeded();
      await link.click();
      await atPath(page, SIM);
      await simulatorReady(page);
      await page.waitForTimeout(4000);
      const docs = simDocs(log);
      ok(`link arrival (from ${from}): the /simulator document was requested`, docs.length === 1, `${docs.length} document load(s)`);
      ok('link arrival: the document carried content-security-policy', docs.length > 0 && docs.every((d) => !!d.csp), docs[0] && docs[0].csp ? docs[0].csp.slice(0, 60) + '…' : 'no header');
      if (log.gtag) {
        const views = log.pageViews.slice(viewsBefore).filter((u) => /\/simulator/.test(u));
        ok('link arrival: one page_view for the simulator, not two', views.length === 1, `${views.length} sent`);
      } else console.log('note Google Analytics is not active on this build, so page views were not counted here');

      // 4. Leaving loads the next page as a document without the policy.
      const before = log.documents.length;
      await page.locator('header a[aria-label="mBOLDen Change home"]').first().click();
      await atPath(page, '/');
      await page.waitForLoadState('load');
      const left = log.documents.slice(before);
      ok('leaving: the next page was loaded as a document', left.length === 1 && left[0].path === '/', JSON.stringify(left.map((d) => d.path)));
      ok('leaving: that document has no content-security-policy', left.length === 1 && !left[0].csp);

      // 5. Back and forward.
      await page.goBack({ waitUntil: 'load' });
      await simulatorReady(page);
      ok('Back returns to the simulator', new URL(page.url()).pathname === SIM);
      await page.goBack({ waitUntil: 'load' });
      await page.waitForTimeout(1000);
      const backPath = new URL(page.url()).pathname;
      ok('Back again returns to the page before it', backPath !== SIM && (await page.locator('[data-sim-root]').count()) === 0, backPath);
      await page.goForward({ waitUntil: 'load' });
      await simulatorReady(page);
      ok('Forward returns to the simulator', new URL(page.url()).pathname === SIM);
      await page.goForward({ waitUntil: 'load' });
      await page.waitForTimeout(1000);
      ok('Forward again returns to the home page', new URL(page.url()).pathname === '/' && (await page.locator('[data-sim-root]').count()) === 0);
      ok('no errors on the way', log.errors.length === 0, [...new Set(log.errors)].join(' | '));
    }
    await ctx.close();
  }

  // 2. From the search results page, when the simulator is listed there.
  {
    const { ctx, page, log } = await session(browser);
    await page.goto(origin + '/search?q=simulator', { waitUntil: 'load' });
    const found = await page.waitForSelector(`main a[href="${SIM}"], #main-content a[href="${SIM}"]`, { timeout: 15000 }).catch(() => null);
    if (!found) console.log('note the simulator is not listed on the search results page, so that arrival was not tested');
    else {
      await page.locator(`#main-content a[href="${SIM}"]`).first().click();
      await atPath(page, SIM);
      await simulatorReady(page);
      const docs = simDocs(log);
      ok('search results arrival: the /simulator document was requested with the policy', docs.length === 1 && !!docs[0].csp, `${docs.length} document load(s)`);
      // The header's search box from the simulator, then Back.
      await page.locator('header button[aria-label="Search"]:visible').first().click();
      await page.waitForTimeout(1200);
      await page.keyboard.type('simulator');
      await page.keyboard.press('Enter');
      await atPath(page, '/search');
      await page.waitForLoadState('load');
      await page.waitForTimeout(2500);
      const last = log.documents[log.documents.length - 1];
      ok('header search from the simulator ends on a search page loaded as a document, without the policy', last.path === '/search' && !last.csp && (await page.locator('[data-sim-root]').count()) === 0);
      await page.goBack({ waitUntil: 'load' });
      await simulatorReady(page);
      ok('Back from search returns to the simulator, loaded with the policy', !!simDocs(log).slice(-1)[0].csp && new URL(page.url()).pathname === SIM);
      ok('no errors on the way (search)', log.errors.length === 0, [...new Set(log.errors)].join(' | '));
    }
    await ctx.close();
  }

  // 3. A route change that is not a link: the simulator reloads once into its document.
  {
    const { ctx, page, log } = await session(browser);
    await page.goto(origin + '/', { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    const pushed = await page.evaluate((to) => {
      const router = window.next && window.next.router;
      if (!router || !router.push) return false;
      router.push(to);
      return true;
    }, SIM);
    if (!pushed) console.log('note could not trigger a route change without a link on this build, so the reload fallback was not tested');
    else {
      await atPath(page, SIM);
      await simulatorReady(page);
      await page.waitForTimeout(5000);
      const docs = simDocs(log);
      ok('route change without a link: exactly one document load of /simulator (no loop)', docs.length === 1, `${docs.length} document load(s)`);
      ok('route change without a link: the document carried the policy', docs.length > 0 && !!docs[0].csp);
      if (log.gtag) {
        const views = log.pageViews.filter((u) => /\/simulator/.test(u));
        console.log(`note page_view hits for the simulator on this fallback path: ${views.length}`);
      }
      await page.goBack({ waitUntil: 'load' });
      await page.waitForTimeout(1000);
      ok('Back after the reload returns to the home page', new URL(page.url()).pathname === '/' && (await page.locator('[data-sim-root]').count()) === 0);
      ok('no errors on the way (fallback)', log.errors.length === 0, [...new Set(log.errors)].join(' | '));
    }
    await ctx.close();
  }

  await browser.close();
  console.log(failed ? `\n${failed} FAILED` : '\nall arrival checks passed');
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(`FAIL while ${step}: ${e.message.split('\n')[0]}`);
  process.exit(1);
});
