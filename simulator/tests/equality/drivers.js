/**
 * Page driver for the simulator's snapshot test
 * (simulator/tests/snapshot/snapshot.js): the steps a visitor takes on the
 * website's /simulator, and the readers for the values the test records.
 */
'use strict';

const NUM = /[−-]?\$?\d[\d,]*(?:\.\d+)?%?/g;
const normNum = (s) => s.replace('−', '-');

/** Number tokens in a block of text, ignoring the results screen's generation date. */
function numbersIn(text) {
  const clean = text.replace(/Generated:? [A-Z][a-z]+ \d{1,2}, \d{4}/g, '');
  return [...new Set((clean.match(NUM) || []).map(normNum))].sort();
}

/** Reads the budget card text ("Surplus: $113 ... Income $1,680 ...") into numbers. */
function parseMoney(s) {
  if (s == null) return null;
  const m = String(s).replace('−', '-').match(/-?\$?-?[\d,]+/);
  return m ? Number(m[0].replace(/[$,]/g, '')) : null;
}

// ─── Website build ──────────────────────────────────────────────────────────
class NewDriver {
  constructor(page, url) {
    this.page = page;
    this.url = url;
    this.name = 'website';
  }

  /** Waits for counting numbers (useCountTo) to reach their values. */
  async settle() {
    await this.page.waitForFunction(() => !document.querySelector('[data-counting]'), null, { timeout: 15000 });
  }

  async open() {
    await this.page.goto(this.url, { waitUntil: 'load', timeout: 120000 });
    await this.page.waitForSelector('[data-sim-root][data-ready]', { timeout: 120000 });
  }

  /** Visible simulator text, without the site header/footer or [data-sim-ignore] parts. */
  async text({ hideOptions = false } = {}) {
    await this.page.mouse.move(0, 0); // no hover tooltips in the reading
    await this.settle();
    return this.page.evaluate((hide) => {
      const root = document.querySelector('[data-sim-root]');
      const hidden = [...root.querySelectorAll(hide ? '[data-sim-ignore], [data-sim="option"]' : '[data-sim-ignore]')];
      hidden.forEach((e) => (e.dataset.prevDisplay = e.style.display, e.style.display = 'none'));
      const t = root.innerText;
      hidden.forEach((e) => (e.style.display = e.dataset.prevDisplay));
      return t;
    }, hideOptions);
  }

  async numbers(opts) {
    return numbersIn(await this.text(opts));
  }

  async begin() {
    await this.page.click('button:has-text("Begin the simulation")');
  }

  async householdCards() {
    return this.page.$$eval('[data-sim="household-card"]', (cards) =>
      cards.map((c) => {
        const t = c.innerText;
        const g = (re) => (t.match(re) || [])[1];
        const name = c.querySelector('span').textContent.replace(/\s+/g, ' ').trim();
        return { name, income: g(/INCOME\s+(\$[\d,]+)/i), support: g(/SUPPORT\s+(\$[\d,]+)/i), expenses: g(/EXPENSES\s+(\$[\d,]+)/i), stability: g(/Stability: (\d+%)/) };
      }),
    );
  }

  async selectHousehold(name) {
    await this.page.locator('[data-sim="household-card"]', { hasText: name.split(' — ')[0] }).first().click();
  }

  async openBuilder() {
    await this.page.locator('button', { hasText: 'Build Your Own Household' }).click();
  }

  async toggleCA() {
    await this.page.click('[data-sim="ca-toggle"]');
  }

  async answer(label) {
    await this.page.locator('button', { hasText: label }).first().click();
  }

  async selectRegion(name) {
    await this.page.locator(`[data-sim="region"][data-name="${name}"]`).click();
  }

  async expandBreakdown() {
    await this.page.click('[data-sim="breakdown-toggle"]');
  }

  async beginRounds() {
    await this.page.click('button:has-text("Begin policy rounds")');
  }

  async atResults() {
    return (await this.page.locator('[data-sim="results"]').count()) > 0;
  }

  async roundMetrics() {
    await this.settle();
    return this.page.evaluate(() => {
      const q = (s) => {
        const e = document.querySelector(`[data-sim="playbar"] [data-sim="${s}"]`);
        return e ? e.textContent.trim() : null;
      };
      const round = ((q('round') || '').match(/Round (\d+) of (\d+)/) || []).slice(1).join('/');
      const bal = (q('balance') || '').match(/(Surplus|Shortfall): (\$[\d,]+)/);
      const cut = document.querySelector('[data-sim="cut"]');
      return {
        round,
        stability: (q('stability') || '').replace('%', ''),
        income: q('income'),
        support: q('support'),
        expenses: q('expenses'),
        balance: bal ? bal.slice(1).join(' ') : null,
        cut: cut ? cut.textContent.replace(/\s+/g, '').replace('/month', '/month') : null,
      };
    });
  }

  async pickOptions(pick) {
    return this.page.evaluate((pickSrc) => {
      const pickFn = new Function('g', 'n', 'return (' + pickSrc + ')(g, n)');
      const groups = [...document.querySelectorAll('[role="radiogroup"]')];
      groups.forEach((g, i) => {
        const items = [...g.querySelectorAll('[data-sim="option"]')];
        items[pickFn(i, items.length)].click();
      });
      return groups.length;
    }, pick.toString());
  }

  async previousRound() {
    await this.page.locator('[data-sim="round"] button', { hasText: 'Previous round' }).first().click();
  }

  async openProgramInfo() {
    const b = this.page.locator('[data-sim="program-toggle"]');
    if (await b.count()) await b.first().click();
  }

  /**
   * Clicks Confirm (when the round has tradeoffs), reads the after-confirm
   * panel, then clicks Next policy round. Returns the panel's after values.
   */
  async confirmAndNext() {
    const p = this.page;
    const confirm = p.locator('[data-sim="round"] button', { hasText: /^Confirm/ });
    let after = null;
    if (await confirm.count()) {
      await confirm.first().click();
      await p.waitForSelector('[data-sim="what-changed"]');
      await this.settle();
      after = await p.evaluate(() => {
        const vals = [...document.querySelectorAll('[data-sim="what-changed"] [data-sim="after"]')].map((e) => e.textContent.trim());
        const cut = document.querySelector('[data-sim="cut"]');
        return { support: vals[0], balance: vals[1], stability: vals[2], cutAfterConfirm: cut ? cut.textContent.replace(/\s+/g, '') : null };
      });
    }
    await p.locator('[data-sim="round"] button', { hasText: 'Next policy round' }).first().click();
    return after;
  }

  async resultsMetrics() {
    await this.settle();
    return this.page.evaluate(() => {
      const receipt = document.querySelector('[data-sim="receipt"]');
      const lines = receipt
        ? [...receipt.children].filter((l) => l.tagName === 'P' && l.querySelector('strong')).map((l) => l.innerText.replace(/\s+/g, ' ').trim())
        : [];
      const pts = [...document.querySelectorAll('[data-sim="chart-point"]')];
      return {
        receipt: lines,
        chart: pts.map((g) => g.querySelectorAll('text')[0].textContent),
        chartLabels: pts.map((g) => g.querySelectorAll('text')[2]).filter(Boolean).map((x) => x.textContent),
        final: (document.querySelector('[data-sim="final-stability"]') || {}).textContent.replace('%', ''),
      };
    });
  }

  async openSources() {
    await this.page.click('[data-sim="sources-toggle"]');
  }

  async restart() {
    await this.page.locator('button[aria-label="Start over with a new household"]').first().click();
    await this.page.waitForSelector('[data-sim-root][data-screen="select"]');
  }

  async builderSet({ adults, children, income, status, over65ThenBack }) {
    const p = this.page;
    await p.locator('button', { hasText: adults === 1 ? '1 adult' : '2 adults' }).first().click();
    if (over65ThenBack) {
      // Adults 65+ to 1, Social Security as the income source, then adults 65+ back to 0.
      const over65 = p.locator('[role="group"]', { hasText: 'How many adults are age 65 or older?' });
      await over65.locator('button', { hasText: /^1$/ }).click();
      await p.locator('button', { hasText: 'Social Security / retirement' }).click();
      await over65.locator('button', { hasText: /^0$/ }).click();
    }
    await p.selectOption('#sim-hh-children', String(children));
    await p.fill('#sim-hh-income', String(income));
    const label = { citizen: 'SSN (US Citizen', mixed: 'ITIN (Mixed-Status Family)', undocumented: 'ITIN (Fully Undocumented)' }[status];
    await p.locator('label', { hasText: label }).locator('input').check();
  }

  /** Builder step 3: choose a region. */
  async builderRegion(name) {
    await this.page.locator('[data-sim="builder-step"] button', { has: this.page.locator('span', { hasText: new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }) }).first().click();
  }

  /**
   * Results screen: opens Download Summary and reads the new window's name,
   * starting stability and the expense total in its balance lines.
   */
  async readSummary() {
    const [popup] = await Promise.all([
      this.page.context().waitForEvent('page'),
      this.page.locator('[data-sim="results"] button', { hasText: 'Download Summary' }).click(),
    ]);
    await popup.waitForLoadState();
    const data = await popup.evaluate(() => {
      const box = (label) => {
        const l = [...document.querySelectorAll('.stat-box .lbl')].find((e) => e.textContent.trim() === label);
        return l ? l.parentElement.querySelector('.val').textContent.trim() : null;
      };
      const expenses = [...new Set([...document.querySelectorAll('.stat-box .lbl')].map((e) => (e.textContent.match(/− (\$[\d,]+) expenses/) || [])[1]).filter(Boolean))];
      return {
        title: document.title,
        heading: document.querySelector('h1').textContent,
        startingStability: box('Starting stability'),
        finalStability: box('Final stability'),
        expenses,
        printButton: !!document.querySelector('button.print-btn'),
      };
    });
    await popup.close();
    return data;
  }

  async builderNext() {
    await this.page.locator('button', { hasText: /^(Next|Start Simulation)$/ }).first().click();
  }

  async builderTitle() {
    return this.page.evaluate(() => (document.querySelector('[data-sim-root] h1') || {}).innerText || '');
  }
}

// Where the analytics tags report to. gtag.js itself (googletagmanager.com) is
// not on this list: it still loads, so the page's security policy is exercised.
const ANALYTICS_REPORTS =
  /^https:\/\/(?:[a-z0-9-]+\.)*(?:google-analytics\.com|analytics\.google\.com|doubleclick\.net|googlesyndication\.com|googleadservices\.com)\/|^https:\/\/www\.google\.com\/(?:g\/collect|ccm\/|pagead\/|ads\/)/i;

/**
 * Test runs must not count as visits. Vercel Analytics gets an empty script
 * (locally it doesn't exist), and anything the Google tag would report is
 * answered here instead of being sent.
 */
async function stubAnalytics(context) {
  await context.route('**/_vercel/insights/**', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
  await context.route((u) => ANALYTICS_REPORTS.test(u.href), (r) => r.fulfill({ status: 204, body: '' }));
}

module.exports = { NewDriver, numbersIn, parseMoney, stubAnalytics };
