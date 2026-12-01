// One-time transform: turns the October 2026 reference build into the December 2026
// reference build (audit fixes F-01, F-03, F-06). The new build was produced and verified
// in the Benefits Engine pipeline; this script reproduces it byte for byte and checks the
// sha256 before writing. Run from the repo root: node simulator/tools/apply-2026-12-audit-fixes.mjs
import fs from 'node:fs';
import crypto from 'node:crypto';
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const REF = 'simulator/reference/index.html';
const ENGINE = 'frontend/lib/simulator/engine/engine.js';
const OLD_REF = '9a7aaeca726e4b9df6443554cce884dd121bb272516760c606664137a2d27374';
const NEW_REF = '51c9c5e475b38958c9482fd0fd2aa2d727f0bbbd94bf1b2b39ff446fa539e995';
const OLD_ENGINE = '3aa77c110d2b65b893257f01f36bea8c9134b26a3d1755183ab3692b5f791ff7';
const NEW_ENGINE = '58f118d473578ba2abf92917e9598b3d4a85afa4da316a74de31e78df8f7d5ad';
const OPS = [
 {
  "line": 7270,
  "from": "    const mapLevel = idx(cw.map[region][h.calworksExempt ? 'exempt' : 'nonExempt'], auSize,",
  "to": "    const mapLevel = idx(cw.map[region][status], auSize,"
 },
 {
  "line": 7641,
  "remove": [],
  "insert": [
   "    // DHCS rounded monthly MAGI Medi-Cal limits (ACWDL 26-01), the same table",
   "    // engine.calcMediCal uses. [Dec 2026 audit F-03]",
   "    medicalLimits: function (size) {",
   "      var mc = window.ENGINE_PARAMS.medical, n = Math.max(1, size);",
   "      function at(arr, inc) { return n <= 8 ? arr[n - 1] : arr[7] + (n - 8) * inc; }",
   "      return { adult138: at(mc.monthlyAdult138, mc.monthlyAdult138Increment),",
   "               child266: at(mc.monthlyChild266, mc.monthlyChild266Increment) };",
   "    },"
  ]
 },
 {
  "line": 8326,
  "remove": [
   "      const medicaidLimit = baseFPL * 1.38 / 12; // Monthly comparison"
  ],
  "insert": [
   "      // California compares monthly income with the DHCS rounded monthly chart",
   "      // (ACWDL 26-01); national mode keeps annual FPL / 12. [Dec 2026 audit F-03]",
   "      const medicaidLimit = opts.caMonthlyChart",
   "        ? EngineAdapter.medicalLimits(members).adult138",
   "        : baseFPL * 1.38 / 12; // Monthly comparison"
  ]
 },
 {
  "line": 8513,
  "remove": [
   "      const medicalAdultLimit = baseFPL * 1.38 / 12;",
   "      const medicalChildLimit = baseFPL * 2.66 / 12;"
  ],
  "insert": [
   "      // DHCS rounded monthly chart (ACWDL 26-01), as in the engine. [Dec 2026 audit F-03]",
   "      const medicalLimits = EngineAdapter.medicalLimits(members);",
   "      const medicalAdultLimit = medicalLimits.adult138;",
   "      const medicalChildLimit = medicalLimits.child266;"
  ]
 },
 {
  "line": 8663,
  "remove": [],
  "insert": [
   "      // Preset households: recompute the income-tested federal rows at the same",
   "      // CA-adjusted income the California programs use, and at the sub-region's",
   "      // adjusted costs (same rounding as adjustExpenses). Before this, CalFresh, EITC",
   "      // and CTC stayed at their national-income values while the income on screen",
   "      // rose. housing and childMedicaid stay curated, as in the load-time",
   "      // regeneration. Custom households set their own income and are not recomputed.",
   "      // [Dec 2026 audit F-01; closes July audit M1]",
   "      let fedBenefits = household.benefits;",
   "      let fedCredits = household.annualCredits;",
   "      if (!household.isCustom) {",
   "        const housingMult = (region && region.housingMult) || 1.0;",
   "        const otherMult = (region && region.otherMult) || 1.0;",
   "        const exp = household.expenses || {};",
   "        const caCost = (key) => Math.round((exp[key] || 0) * (key === \"housing\" ? housingMult : otherMult));",
   "        const fedRes = calculateEligibility(adjustedIncome, comp.adults, comp.children, comp.childrenAges,",
   "          !!household.mixedStatus, comp.adultsOver65, {",
   "            incomeSource: household.incomeSource || \"employment\",",
   "            childcareCost: caCost(\"childcare\"),",
   "            housingCost: caCost(\"housing\"),",
   "            medicalCost: caCost(\"healthcare\") + caCost(\"medications\"),",
   "            fullyUndocumented: !!household.fullyUndocumented,",
   "            caMonthlyChart: true,",
   "          });",
   "        const FED_SKIP = { housing: true, childMedicaid: true };",
   "        fedBenefits = { ...household.benefits };",
   "        Object.keys(fedBenefits).forEach(k => {",
   "          if (FED_SKIP[k]) return;",
   "          if (fedRes[k]) fedBenefits[k] = fedRes[k].default;",
   "        });",
   "        if (household.annualCredits) {",
   "          fedCredits = { ...household.annualCredits };",
   "          const before = household.annualCredits;",
   "          if (fedRes.eitc && \"eitc\" in before && fedRes.eitc.default !== before.eitc) {",
   "            fedCredits.eitc = fedRes.eitc.default;",
   "            fedCredits.eitcNote = fedCredits.eitc < before.eitc",
   "              ? \"Federal EITC calculated at this region's wages. At this income the family is in the phaseout range, so the credit is below the maximum. EITC is fully refundable.\"",
   "              : \"Federal EITC calculated at this region's wages. EITC is fully refundable.\";",
   "          }",
   "          if (fedRes.ctc && \"ctc\" in before && fedRes.ctc.default !== before.ctc) {",
   "            fedCredits.ctc = fedRes.ctc.default;",
   "            fedCredits.ctcNote = \"CTC is $2,200 per child, calculated at this region's wages. Part of it offsets the federal income tax the family owes. The rest comes back as the refundable Additional Child Tax Credit (ACTC): 15% of earnings over $2,500, up to $1,700 per child.\";",
   "          }",
   "        }",
   "      }",
   ""
  ]
 },
 {
  "line": 8665,
  "from": "        tanf: { default: household.benefits.ta",
  "to": "        tanf: { default: fedBenefits.ta"
 },
 {
  "line": 8668,
  "from": "        medicaid: { default: (household.benefits.medicaid || 0) + (household.benefits.ch",
  "to": "        medicaid: { default: (fedBenefits.medicaid || 0) + (fedBenefits.ch"
 },
 {
  "line": 8721,
  "from": "      enhanced.benefits = { ...household.benefits, .",
  "to": "      enhanced.benefits = { ...fedBenefits, ."
 },
 {
  "line": 8725,
  "from": "      enhanced.annualCredits = { ...household.annualCredits, .",
  "to": "      enhanced.annualCredits = { ...fedCredits, ."
 },
 {
  "line": 11172,
  "from": "stom household incomes are not adjusted.</p>",
  "to": "stom household incomes are not adjusted. For preset households, CalFresh, Medicaid, school meals, WIC, LIHEAP and the federal EITC and CTC are recalculated at the adjusted income and at the sub-region's adjusted housing, childcare and medical costs, so the federal and California rows use the same income. Housing assistance and children's Medicaid values remain curated.</p>"
 }
];
const ENGINE_FROM = "cw.map[region][h.calworksExempt ? 'exempt' : 'nonExempt']";
const ENGINE_TO = "cw.map[region][status]";

const refBuf = fs.readFileSync(REF);
if (sha(refBuf) === NEW_REF) { console.log('reference already at the December build'); }
else {
  if (sha(refBuf) !== OLD_REF) throw new Error('reference is not the October build: ' + sha(refBuf));
  const lines = refBuf.toString('utf8').split('\n');
  // apply from the bottom up so earlier line numbers stay valid
  for (const op of [...OPS].reverse()) {
    const i = op.line - 1;
    if (op.from !== undefined) {
      if (lines[i].split(op.from).length !== 2) throw new Error('anchor not found once on line ' + op.line);
      lines[i] = lines[i].replace(op.from, () => op.to);
    } else {
      const got = lines.slice(i, i + op.remove.length);
      if (JSON.stringify(got) !== JSON.stringify(op.remove)) throw new Error('unexpected text at line ' + op.line);
      lines.splice(i, op.remove.length, ...op.insert);
    }
  }
  const out = Buffer.from(lines.join('\n'), 'utf8');
  if (sha(out) !== NEW_REF) throw new Error('result sha256 ' + sha(out) + ' is not the expected ' + NEW_REF);
  fs.writeFileSync(REF, out);
  console.log('reference build updated: ' + NEW_REF);
}
const engBuf = fs.readFileSync(ENGINE);
if (sha(engBuf) === NEW_ENGINE) { console.log('engine.js already updated'); }
else {
  if (sha(engBuf) !== OLD_ENGINE) throw new Error('engine.js is not the October file: ' + sha(engBuf));
  const src = engBuf.toString('utf8');
  if (src.split(ENGINE_FROM).length !== 2) throw new Error('engine anchor not found once');
  const out = Buffer.from(src.replace(ENGINE_FROM, () => ENGINE_TO), 'utf8');
  if (sha(out) !== NEW_ENGINE) throw new Error('engine.js result sha256 ' + sha(out) + ' is not the expected ' + NEW_ENGINE);
  fs.writeFileSync(ENGINE, out);
  console.log('engine.js updated: ' + NEW_ENGINE);
}
