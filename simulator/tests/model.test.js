/**
 * Checks the simulator's household model (frontend/lib/simulator/model.js) on its own,
 * without a browser: national presets, the California layer, the Medi-Cal cutoffs, preset
 * composition, the California questions, CARE limits and the Download Summary builder.
 * Run: node simulator/tests/model.test.js  (from the repo root, Node 22+)
 *
 * The snapshot test proves the page still shows its recorded numbers. This file checks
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

  console.log('\n== Preset composition lives on the household (December 2026 code audit, C-08) ==');
  // The values the two maps in model.js held before they were removed.
  const composition = {
    'single-mom': { adults: 1, children: 2, childrenAges: [4, 9], adultsOver65: 0 },
    'elderly-couple': { adults: 2, children: 0, childrenAges: [], adultsOver65: 2 },
    'working-family': { adults: 2, children: 3, childrenAges: [2, 7, 12], adultsOver65: 0 },
    'mixed-status': { adults: 2, children: 3, childrenAges: [3, 8, 13], adultsOver65: 0 },
    'undocumented': { adults: 2, children: 2, childrenAges: [4, 10], adultsOver65: 0 },
    'middle-class': { adults: 2, children: 2, childrenAges: [10, 7], adultsOver65: 0 },
  };
  check('six presets', M.HOUSEHOLDS.map((h) => h.id), Object.keys(composition));
  for (const [id, want] of Object.entries(composition)) {
    const h = hh(id);
    check(`${id}: adults, children, childrenAges, adultsOver65`, { adults: h.adults, children: h.children, childrenAges: h.childrenAges, adultsOver65: h.adultsOver65 }, want);
    check(`${id}: members = adults + children`, h.members, want.adults + want.children);
  }

  console.log('\n== The Medi-Cal question: unanswered, whole family, children only, no one enrolled ==');
  // "No one enrolled" means no child is enrolled either (Minh, December 2026): the
  // answer removes the Ramirez family's children's Medicaid row, as it already removed
  // the Chen family's coverage. Unanswered is the same as "whole family enrolled".
  const mediCal = (id, rid, answer) => M.applyCALayer(hh(id), ca(rid), answer ? { medicalEnrolledPreFreeze: answer } : {});
  const without = (obj, key) => Object.fromEntries(Object.entries(obj).filter(([k]) => k !== key));
  for (const rid of ['ca-bay-area', 'ca-central-valley']) {
    // Chen: no federal rows for health coverage; the California row carries it.
    const chenRows = (answer) => mediCal('undocumented', rid, answer).benefits;
    check(`Chen x ${rid}: unanswered`, chenRows(null), { schoolLunch: 65, wic: 75, medicalExpansion: 1500, careDiscount: 55 });
    check(`Chen x ${rid}: whole family enrolled`, chenRows('all'), { schoolLunch: 65, wic: 75, medicalExpansion: 1500, careDiscount: 55 });
    check(`Chen x ${rid}: children only`, chenRows('children-only'), { schoolLunch: 65, wic: 75, medicalExpansion: 600, careDiscount: 55 });
    check(`Chen x ${rid}: no one enrolled`, chenRows('none'), { schoolLunch: 65, wic: 75, careDiscount: 55 });

    // Ramirez: children's Medicaid is the federal row; the California row is the parents' coverage.
    const grant = rid === 'ca-bay-area' ? 924 : 950;
    const base = { snap: 808, childMedicaid: 900, schoolLunch: 130, wic: 75, careDiscount: 55, caChildcare: 350 };
    const rzRows = (answer) => mediCal('mixed-status', rid, answer).benefits;
    check(`Ramirez x ${rid}: unanswered`, rzRows(null), { snap: 808, childMedicaid: 900, schoolLunch: 130, wic: 75, medicalExpansion: 900, careDiscount: 55, caChildcare: 350 });
    check(`Ramirez x ${rid}: whole family enrolled`, rzRows('all'), { snap: 808, childMedicaid: 900, schoolLunch: 130, wic: 75, medicalExpansion: 900, careDiscount: 55, caChildcare: 350 });
    check(`Ramirez x ${rid}: children only`, rzRows('children-only'), base);
    check(`Ramirez x ${rid}: no one enrolled`, rzRows('none'), without(base, 'childMedicaid'));
    check(`Ramirez x ${rid}: children only and no one enrolled differ by exactly the children's coverage`, without(rzRows('children-only'), 'childMedicaid'), rzRows('none'));
    for (const answer of [null, 'all', 'children-only', 'none']) {
      const e = mediCal('mixed-status', rid, answer);
      // Cash support, the tax credits and the unclaimed CalWORKs grant do not depend on the answer.
      check(`Ramirez x ${rid}, ${answer || 'unanswered'}: cash support, CalEITC, unclaimed CalWORKs`, [M.getCashBenefitTotal(e.benefits), e.caAnnualCredits.caleitc, e.calworksUnclaimed.amount], [1213, mediCal('mixed-status', rid, 'all').caAnnualCredits.caleitc, grant]);
    }
    // With no health coverage row left, the Medicaid rounds do not apply, as for any household without one.
    const medicaidCap = M.POLICY_ROUNDS.find((r) => r.id === 'medicaid-cap');
    check(`Ramirez x ${rid}: the Medicaid cuts round applies unless no one is enrolled`, [null, 'all', 'children-only', 'none'].map((a) => medicaidCap.appliesTo(mediCal('mixed-status', rid, a))), [true, true, true, false]);
    check(`Chen x ${rid}: the Medicaid cuts round never applies`, [null, 'all', 'children-only', 'none'].map((a) => medicaidCap.appliesTo(mediCal('undocumented', rid, a))), [false, false, false, false]);
  }
  check('the answer does not change the preset itself', hh('mixed-status').benefits.childMedicaid, 900);
  // The household intro's note lists children's Medicaid for every answer except "no one enrolled".
  const WITH = 'What they receive flows through their citizen children: their share of CalFresh, children\u2019s Medicaid, school meals, and WIC.';
  const WITHOUT = 'What they receive flows through their citizen children: their share of CalFresh, school meals and WIC.';
  for (const rid of ['ca-bay-area', 'ca-central-valley']) {
    const notes = [null, 'all', 'children-only', 'none'].map((a) => mediCal('mixed-status', rid, a).baselineNote);
    check(`Ramirez x ${rid}: the note's sentence by answer`, notes.map((n) => [n.includes(WITH), n.includes(WITHOUT)]), [[true, false], [true, false], [true, false], [false, true]]);
    check(`Ramirez x ${rid}: nothing else in the note changes`, notes[3].replace(WITHOUT, WITH), notes[0]);
    check(`Chen x ${rid}: the note does not change`, mediCal('undocumented', rid, 'none').baselineNote, hh('undocumented').baselineNote);
  }
  check('the preset note itself is unchanged', hh('mixed-status').baselineNote.includes(WITH), true);
  // Other households are not asked the question; an answer leaves their rows alone.
  for (const id of ['single-mom', 'elderly-couple', 'working-family', 'middle-class']) {
    check(`${id}: "none" changes nothing`, mediCal(id, 'ca-bay-area', 'none').benefits, mediCal(id, 'ca-bay-area', null).benefits);
  }

  console.log('\n== The CalWORKs question (C-08) ==');
  for (const rid of ['ca-bay-area', 'ca-central-valley']) {
    const rz = (opts) => M.applyCALayer(hh('mixed-status'), ca(rid), opts);
    const grant = rid === 'ca-bay-area' ? 924 : 950;
    const yes = rz({ calworksApplied: true });
    check(`Ramirez x ${rid}: CalWORKs applied, grant counted as cash support`, [yes.benefits.tanf, M.getCashBenefitTotal(yes.benefits), yes.calworksUnclaimed], [grant, 1213 + grant, undefined]);
    for (const [label, opts] of [['not applied', { calworksApplied: false }], ['unanswered', {}]]) {
      const no = rz(opts);
      check(`Ramirez x ${rid}: CalWORKs ${label}, grant shown as unclaimed`, [no.benefits.tanf, M.getCashBenefitTotal(no.benefits), no.calworksUnclaimed.amount], [undefined, 1213, grant]);
    }
  }

  console.log('\n== CARE income limits: CPUC schedule, June 1, 2026 through May 31, 2027 ==');
  check('limits by household size', M.CARE_INCOME_LIMITS, { 1: 43280, 2: 43280, 3: 54640, 4: 66000, 5: 77360, 6: 88720, 7: 100080, 8: 111440 });
  const care = (annual, adults, children) => M.calculateCAEligibility(annual / 12, adults, children, Array(children).fill(9), false, 0, { calworksRegion: 1, incomeSource: 'employment' }, fr).careDiscount.eligible;
  check('household of 4 at $66,000: eligible', care(66000, 2, 2), true);
  check('household of 4 at $66,012: not eligible', care(66012, 2, 2), false);
  check('household of 8 at $111,432: eligible', care(111432, 2, 6), true);
  check('household of 8 at $111,444: not eligible', care(111444, 2, 6), false);
  // No preset's CARE eligibility changes in any sub-region against the June 2025 to May 2026 schedule.
  const OLD_CARE = { 1: 42300, 2: 42300, 3: 53300, 4: 64300, 5: 75300, 6: 86300, 7: 97300, 8: 108300 };
  for (const h of M.HOUSEHOLDS) {
    const got = M.CA_SUBREGIONS.map((r) => M.applyCALayer(h, r, {})).map((e) => e.caEligibility.careDiscount.eligible);
    const before = M.CA_SUBREGIONS.map((r) => M.applyCALayer(h, r, {})).map((e) => e.monthlyIncome * 12 <= OLD_CARE[Math.min(h.members, 8)]);
    check(`${h.id}: CARE eligibility unchanged in all ${M.CA_SUBREGIONS.length} sub-regions`, got, before);
  }

  console.log('\n== Build Your Own: income source with no adult 65 or older (C-07) ==');
  // 2 adults, 2 children under 5, $2,000 a month, citizen, National Average, with the
  // builder's own expense estimate (the page passes childcare, housing and medical costs).
  const est = M.estimateExpenses(2, 2, true, false);
  const builder = (incomeSource) => {
    const r = M.calculateEligibility(2000, 2, 2, [3, 3], false, 0, { incomeSource, childcareCost: est.childcare || 0, housingCost: est.housing || 0, medicalCost: (est.healthcare || 0) + (est.medications || 0), fullyUndocumented: false });
    return [r.snap.default, r.eitc.default, r.ctc.default];
  };
  check('a stale "retirement": CalFresh, EITC, CTC', builder('retirement'), [962, 0, 0]);
  check('employment: CalFresh, EITC, CTC', builder('employment'), [1023, 7152, 3225]);

  console.log('\n== Download Summary (C-01, C-06) ==');
  // A Build Your Own household in High-Cost Metro. Its expenses are stored already
  // adjusted for the region, as HouseholdBuilder.jsx stores them.
  const highCost = M.REGIONS.find((r) => r.id === 'high-cost');
  const badName = '<b>Test</b> & <img src=x onerror=alert(1)>';
  const custom = {
    id: 'custom-test', name: badName, description: '2 adults, 2 children. Monthly income: $2,000.', isCustom: true,
    monthlyIncome: 2000, members: 4, adults: 2, children: 2, childrenAges: ['under5', 'under5'], adultsOver65: 0,
    mixedStatus: false, fullyUndocumented: false, baselineQuality: 41, customRegion: highCost,
    benefits: { snap: 1023, medicaid: 1400 }, annualCredits: { ctc: 3225, eitc: 7152 },
    expenses: M.adjustExpenses(est, highCost),
  };
  const ownTotal = M.getExpenseTotal(custom.expenses);
  const doubled = M.getExpenseTotal(M.adjustExpenses(custom.expenses, highCost));
  check('High-Cost Metro expenses: own total, and what applying the region twice would give', [ownTotal, doubled], [5316, 7347]);
  const summary = (extra) => M.buildSimulationSummaryHtml({ household: custom, region: highCost, expenses: custom.expenses, startScore: 41, finalBenefits: custom.benefits, finalScore: 41, allChoices: [], skippedRounds: [], rounds: [], generatedOn: 'TEST DATE', ...extra });
  const html = summary({});
  check('builder is pure: same input, same string', summary({}), html);
  check('expense total is the household\'s own', [html.includes('− $5,316 expenses'), html.includes('7,347')], [true, false]);
  check('without expenses passed in, a custom household\'s own expenses are used', summary({ expenses: undefined }).includes('− $5,316 expenses'), true);
  const escaped = '&lt;b&gt;Test&lt;/b&gt; &amp; &lt;img src=x onerror=alert(1)&gt;';
  check('name is escaped in the title', html.includes(`<title>Safety Net Simulation Summary — ${escaped}</title>`), true);
  check('name is escaped in the heading', html.includes(`<h1>${escaped}</h1>`), true);
  check('no tag from the name reaches the page', [html.includes('<img'), html.includes('<b>Test')], [false, false]);
  check('escapeHtml', M.escapeHtml(`<a href="x" onclick='y'>&`), '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;');
  check('no inline script handlers in the summary', /\son[a-z]+\s*=/i.test(html.split(escaped).join('')), false);
  check('region and date are placed as text', html.includes('Region: High-Cost Metro<br/>Generated: TEST DATE'), true);
  // Starting stability is the first score on the results trajectory, not baselineQuality.
  // Maria in the Bay Area: baselineQuality 50, plus the California bonus = 56 at the start.
  const mariaCA = M.applyCALayer(hh('single-mom'), ca('ca-bay-area'), {});
  const startScore = M.calculateStartingScore(mariaCA, true);
  const mariaHtml = M.buildSimulationSummaryHtml({ household: mariaCA, region: ca('ca-bay-area'), expenses: M.adjustExpenses(mariaCA.expenses, ca('ca-bay-area')), startScore, finalBenefits: mariaCA.benefits, finalScore: startScore, allChoices: [], skippedRounds: [], rounds: [], generatedOn: 'TEST DATE' });
  check('Maria, Bay Area: baselineQuality and starting score', [mariaCA.baselineQuality, startScore], [50, 56]);
  check('summary prints the starting score', [mariaHtml.includes('>56%</div><div class="lbl">Starting stability'), mariaHtml.includes('>50%</div><div class="lbl">Starting stability')], [true, false]);

  console.log('\n== Starting score: uninsured children start 8 points lower (California mode only) ==');
  // Minh, December 2, 2026. The penalty must stay equal to the "skip preventive care
  // and checkups" tradeoff: if either one changes, this fails.
  const skipCheckups = M.TRADEOFF_OPTIONS.healthcare.find((o) => o.id === 'skip-checkups');
  check('the penalty equals the skip-checkups tradeoff (severity x 4)', M.UNINSURED_CHILDREN_PENALTY, skipCheckups.severity * 4);
  check('the penalty is 8', [M.UNINSURED_CHILDREN_PENALTY, skipCheckups.severity], [8, 2]);
  const caLayer = (id, rid, answer, calworks) => M.applyCALayer(hh(id), ca(rid), { ...(answer ? { medicalEnrolledPreFreeze: answer } : {}), ...(calworks != null ? { calworksApplied: calworks } : {}) });
  const start = (id, rid, answer, calworks) => M.calculateStartingScore(caLayer(id, rid, answer, calworks), true);
  // [Medi-Cal answer, CalWORKs answer (undefined = unanswered), starting score], by hand:
  //   Ramirez baseline 31, Chen baseline 28, plus 2 for each California row above $0.
  const ramirezStarts = [
    ['none', undefined, 29], ['none', false, 29], ['none', true, 31],
    ['children-only', undefined, 37], ['children-only', false, 37], ['children-only', true, 39],
    ['all', undefined, 39], ['all', false, 39], ['all', true, 41],
    [null, undefined, 39],
  ];
  const chenStarts = [['none', 22], ['children-only', 32], ['all', 32], [null, 32]];
  const calworksLabel = (c) => (c === true ? 'applied' : c === false ? 'not applied' : 'unanswered');
  for (const rid of ['ca-bay-area', 'ca-central-valley']) {
    for (const [answer, calworks, want] of ramirezStarts) {
      check(`Ramirez x ${rid}: Medi-Cal ${answer || 'unanswered'}, CalWORKs ${calworksLabel(calworks)}`, start('mixed-status', rid, answer, calworks), want);
    }
    for (const [answer, want] of chenStarts) {
      check(`Chen x ${rid}: Medi-Cal ${answer || 'unanswered'}`, start('undocumented', rid, answer), want);
    }
    check(`Ramirez x ${rid}: penalty by answer`, [null, 'all', 'children-only', 'none'].map((a) => M.uninsuredChildrenPenalty(caLayer('mixed-status', rid, a))), [0, 0, 0, 8]);
    check(`Chen x ${rid}: penalty by answer`, [null, 'all', 'children-only', 'none'].map((a) => M.uninsuredChildrenPenalty(caLayer('undocumented', rid, a))), [0, 0, 0, 8]);
  }
  // California off: no penalty for any household, whatever fields it carries.
  for (const h of M.HOUSEHOLDS) {
    check(`${h.id}: California off, no penalty, start = baseline`, [M.uninsuredChildrenPenalty(h), M.uninsuredChildrenPenalty({ ...h, medicalEnrollment: 'none' }), M.calculateStartingScore(h, false)], [0, 0, h.baselineQuality]);
  }
  // The four households that are not asked the question, California on, even with "none" passed.
  for (const id of ['single-mom', 'elderly-couple', 'working-family', 'middle-class']) {
    const e = caLayer(id, 'ca-bay-area', 'none');
    check(`${id}: California on with "none" passed, no penalty, same start as unanswered`, [e.medicalEnrollment, M.uninsuredChildrenPenalty(e), M.calculateStartingScore(e, true)], ['none', 0, start(id, 'ca-bay-area', null)]);
  }
  // A mixed-status household with no children: nothing to charge.
  const noChildren = M.applyCALayer({ ...hh('mixed-status'), children: 0, childrenAges: [], members: 2 }, ca('ca-bay-area'), { medicalEnrolledPreFreeze: 'none' });
  check('mixed-status, no children, "none": no penalty', [noChildren.medicalEnrollment, noChildren.children, M.uninsuredChildrenPenalty(noChildren)], ['none', 0, 0]);
  // The floor: a score below 8 before the penalty stops at 0.
  const low = (baselineQuality) => ({ caState: true, medicalEnrollment: 'none', mixedStatus: true, children: 2, caBenefits: {}, baselineQuality });
  check('the floor: 5 before the penalty gives 0, not -3', [M.uninsuredChildrenPenalty(low(5)), M.calculateStartingScore(low(5), true)], [8, 0]);
  check('the floor: 8 gives 0, 9 gives 1', [M.calculateStartingScore(low(8), true), M.calculateStartingScore(low(9), true)], [0, 1]);
  // The penalty comes off after the 97 cap.
  check('the penalty comes off after the 97 cap', M.calculateStartingScore({ ...low(96), caBenefits: { careDiscount: 55, caChildcare: 350 } }, true), 89);

  console.log('\n==============================');
  console.log('passed: ' + passed + '  failed: ' + failed);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
