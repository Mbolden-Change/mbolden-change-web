/**
 * Checks the simulator's household model (frontend/lib/simulator/model.js) on its own,
 * without a browser: national presets, the California layer and the Medi-Cal cutoffs.
 * Run: node simulator/tests/model.test.js  (from the repo root, Node 22+)
 *
 * The equality harness proves the website matches the reference build. This file checks
 * that the model's numbers are right. Expected values marked "by hand" were worked out
 * from the program rules and parameters.json (December 2026 audit, findings F-01 and F-03).
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const lib = path.join(__dirname, '..', '..', 'frontend', 'lib', 'simulator');
let passed = 0, failed = 0;
function check(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) { passed++; console.log('  ok  ' + name); }
  else { failed++; console.error('FAIL  ' + name + '\n      want ' + JSON.stringify(want) + '\n      got  ' + JSON.stringify(got)); }
}

// Node needs `with { type: 'json' }` on JSON imports and the site's bundler does not, so
// load copies of the two modules with only their import lines adjusted.
async function loadModel() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sim-model-'));
  fs.cpSync(path.join(lib, 'engine'), path.join(dir, 'engine'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'engine', 'package.json'), '{"type":"commonjs"}');
  const adapter = fs.readFileSync(path.join(lib, 'adapter.js'), 'utf8')
    .replace(/(from '\.\/engine\/[^']+\.json')/g, "$1 with { type: 'json' }");
  fs.writeFileSync(path.join(dir, 'adapter.mjs'), adapter);
  const model = fs.readFileSync(path.join(lib, 'model.js'), 'utf8').replace("'./adapter.js'", "'./adapter.mjs'");
  fs.writeFileSync(path.join(dir, 'model.mjs'), model);
  return import(pathToFileURL(path.join(dir, 'model.mjs')).href);
}

(async () => {
  const M = await loadModel();
  const hh = (id) => M.HOUSEHOLDS.find((h) => h.id === id);
  const ca = (id) => M.CA_SUBREGIONS.find((r) => r.id === id);

  console.log('\n== National presets (October 2026 numbers, unchanged) ==');
  check('Maria benefits', hh('single-mom').benefits, { snap: 808, medicaid: 1050, tanf: 0, housing: 620, schoolLunch: 65, chip: 0, wic: 75 });
  check('Maria credits', [hh('single-mom').annualCredits.eitc, hh('single-mom').annualCredits.ctc], [7152, 2649]);
  check('James & Dorothy benefits', hh('elderly-couple').benefits, { snap: 468, medicare: 1640, medicaid: 900, housing: 410, liheap: 85, mealProgram: 120 });
  check('Johnsons benefits', hh('working-family').benefits, { snap: 934, medicaid: 1800, schoolLunch: 130, wic: 75, housing: 380 });
  check('Johnsons credits', [hh('working-family').annualCredits.eitc, hh('working-family').annualCredits.ctc], [6376, 5790]);
  check('Ramirez benefits', hh('mixed-status').benefits, { snap: 808, childMedicaid: 900, schoolLunch: 130, wic: 75 });
  check('Chen benefits', hh('undocumented').benefits, { schoolLunch: 65, wic: 75 });
  check('Carters credits', [hh('middle-class').annualCredits.eitc, hh('middle-class').annualCredits.ctc], [0, 4400]);

  console.log('\n== California layer: federal rows follow the regional income and costs (F-01) ==');
  // [income, CalFresh, EITC, CTC] per sub-region. Bay Area and Los Angeles rows by hand:
  //   Maria, Bay Area: income 1,680 x 1.30 = 2,184. Childcare 400 x 1.16 = 464.
  //     CalFresh: 2,184 x 0.8 - 217 - 464 = 1,066.20; shelter capped at 769; net 297.20;
  //     808 - 0.3 x 297.20 = 718.84 -> 718.
  //     EITC (HoH, 2 children, 26,208): 7,152 - 0.2106 x (26,208 - 23,350) = 6,550.
  //     CTC: tax on 26,208 - 23,625 = 258; ACTC = min(4,142, 3,400, 0.15 x 23,708) = 3,400; total 3,658.
  //   Johnsons, Bay Area: income 3,200 x 1.30 = 4,160. Childcare 580 x 1.16 = 673.
  //     CalFresh: 4,160 x 0.8 - 268 - 673 = 2,387; net 1,618; 1,217 - 485.40 = 731.60 -> 731.
  //     EITC (MFJ, 3 children, 49,920): 8,046 - 0.2106 x (49,920 - 30,470) = 3,950.
  //     CTC: tax on 49,920 - 31,500 = 1,842; ACTC = min(4,758, 5,100, 7,113) = 4,758; total 6,600.
  const expected = {
    'single-mom': {
      'ca-bay-area': [2184, 718, 6550, 3658], 'ca-la-metro': [2050, 746, 6889, 3413], 'ca-san-diego': [2016, 751, 6975, 3311],
      'ca-sacramento': [1982, 754, 7061, 3209], 'ca-central-valley': [1848, 771, 7152, 2951], 'ca-inland-empire': [1932, 762, 7152, 3103],
    },
    'working-family': {
      'ca-bay-area': [4160, 731, 3950, 6600], 'ca-la-metro': [3904, 786, 4597, 6600], 'ca-san-diego': [3840, 797, 4759, 6558],
      'ca-sacramento': [3776, 804, 4920, 6481], 'ca-central-valley': [3520, 845, 5567, 6174], 'ca-inland-empire': [3680, 822, 5163, 6366],
    },
  };
  for (const [id, regions] of Object.entries(expected)) {
    for (const [rid, want] of Object.entries(regions)) {
      const e = M.applyCALayer(hh(id), ca(rid), {});
      check(`${id} x ${rid}: income, CalFresh, EITC, CTC`, [e.monthlyIncome, e.benefits.snap, e.annualCredits.eitc, e.annualCredits.ctc], want);
    }
  }
  // James & Dorothy: Social Security is not multiplied, but rent and medical costs are, and
  // the shelter deduction has no cap for a household with an older member. By hand:
  //   Bay Area: rent 980 x 1.85 = 1,813; medical 441 + 534 = 975. 2,340 - 217 - 940 = 1,183;
  //     shelter 1,813 + 686 - 591.50 = 1,907.50; net 0; maximum allotment for 2 = 562.
  //   Central Valley: rent 833; medical 353 + 428 = 781. 2,340 - 217 - 746 = 1,377;
  //     shelter 833 + 686 - 688.50 = 830.50; net 546.50; 562 - 163.95 = 398.05 -> 398.
  const eld = { 'ca-bay-area': 562, 'ca-la-metro': 562, 'ca-san-diego': 562, 'ca-sacramento': 562, 'ca-central-valley': 398, 'ca-inland-empire': 520 };
  for (const [rid, want] of Object.entries(eld)) {
    const e = M.applyCALayer(hh('elderly-couple'), ca(rid), {});
    check(`elderly-couple x ${rid}: income stays 2,340, CalFresh`, [e.monthlyIncome, e.benefits.snap], [2340, want]);
  }
  for (const id of ['mixed-status', 'undocumented', 'middle-class']) {
    for (const r of M.CA_SUBREGIONS) {
      const base = hh(id), e = M.applyCALayer(base, r, {});
      const fed = Object.fromEntries(Object.keys(base.benefits).map((k) => [k, e.benefits[k]]));
      check(`${id} x ${r.id}: federal rows unchanged`, [fed, e.annualCredits.eitc, e.annualCredits.ctc], [base.benefits, base.annualCredits.eitc, base.annualCredits.ctc]);
    }
  }
  const mariaBay = M.applyCALayer(hh('single-mom'), ca('ca-bay-area'), {});
  check('curated rows kept (Maria housing)', mariaBay.benefits.housing, 620);
  check('note replaced when the EITC changes', /this region's wages/.test(mariaBay.annualCredits.eitcNote), true);
  const mariaCV = M.applyCALayer(hh('single-mom'), ca('ca-central-valley'), {});
  check('note kept when the EITC does not change', mariaCV.annualCredits.eitcNote, hh('single-mom').annualCredits.eitcNote);
  check('applyCALayer does not change the preset itself', hh('single-mom').benefits.snap, 808);

  console.log('\n== Medi-Cal cutoffs in California use the DHCS monthly chart (F-03) ==');
  const fr = { tanf: { default: 0 }, medicaid: { default: 0 } };
  const mc = (income) => M.calculateCAEligibility(income, 2, 3, [3, 8, 13], true, 0, { calworksRegion: 1, incomeSource: 'employment' }, fr).medicalExpansion.eligible;
  // Household of 5, mixed status: adults 138% = 4,450, children 266% = 8,576 (ACWDL 26-01).
  check('household of 5 at 8,576: eligible', mc(8576), true);
  check('household of 5 at 8,577: not eligible', mc(8577), false);
  const fedRow = (income, chart) => M.calculateEligibility(income, 1, 2, [4, 9], false, 0, chart ? { caMonthlyChart: true } : {}).medicaid.eligible;
  check('household of 3 at 3,143, California chart: adult eligible', fedRow(3143, true), true);
  check('household of 3 at 3,144, California chart: not eligible', fedRow(3144, true), false);
  check('household of 3 at 3,142, national mode (annual FPL / 12 = 3,141.80): not eligible', fedRow(3142, false), false);

  console.log('\n==============================');
  console.log('passed: ' + passed + '  failed: ' + failed);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
