/* The bridge between the simulator's model (model.js) and the Benefits Engine files in ./engine. */
import BenefitsEngine from './engine/engine.js';
import ENGINE_PARAMS from './engine/parameters.json';
import CALEITC_TABLE_2025 from './engine/caleitc-table-2025.json';

// The adapter code below reads the engine from an object named `window`. This
// module-local object stands in for the browser's, so nothing global is touched.
const window = { ENGINE_PARAMS, CALEITC_TABLE_2025 };

window.ENGINE = BenefitsEngine.create(window.ENGINE_PARAMS, window.CALEITC_TABLE_2025);
window.EngineAdapter = (function () {
  var I = window.ENGINE._internals;
  function baseHH(a) {
    return {
      adults: a.adults, children: a.children, childrenAges: a.childrenAges || [],
      elderlyOrDisabledMember: !!a.isElderly,
      filingStatus: a.adults > 1 ? 'mfj' : (a.children > 0 ? 'hoh' : 'single'),
      earnedMonthly: a.earnedMonthly || 0, unearnedMonthly: a.unearnedMonthly || 0,
      childSupportMonthly: 0, gi: { amountMonthly: 0 },
      immigration: a.fullyUndocumented ? 'undocumented' : (a.mixedStatus ? 'mixed' : 'citizen'),
      region: a.region || 'r1', calworksExempt: false,
      shelterCostMonthly: a.housingCost || 0, childcareCostMonthly: a.childcareCost || 0,
      medicalCostMonthly: a.medicalCost || 0,
      housing: { hasVoucher: false }, taxYear: 2025
    };
  }
  return {
    fplAnnual: window.ENGINE.fplAnnual,
    // DHCS rounded monthly MAGI Medi-Cal limits (ACWDL 26-01), the same table
    // engine.calcMediCal uses. [Dec 2026 audit F-03]
    medicalLimits: function (size) {
      var mc = window.ENGINE_PARAMS.medical, n = Math.max(1, size);
      function at(arr, inc) { return n <= 8 ? arr[n - 1] : arr[7] + (n - 8) * inc; }
      return { adult138: at(mc.monthlyAdult138, mc.monthlyAdult138Increment),
               child266: at(mc.monthlyChild266, mc.monthlyChild266Increment) };
    },
    calfresh: function (a) {
      var h = baseHH(a), d = I.derive(h), r = I.calcCalFresh(h, d);
      var cf = window.ENGINE_PARAMS.calfresh, size = Math.max(1, d.eligibleMembers);
      var maxAllot = size <= 8 ? cf.maxAllotment[size - 1]
                   : cf.maxAllotment[7] + (size - 8) * cf.maxAllotmentIncrement;
      return { eligible: r.eligible, amount: r.amount, maxAllotment: maxAllot, detail: r.detail };
    },
    calworks: function (a) {
      var h = baseHH(a), r = I.calcCalWORKs(h, I.derive(h));
      return { eligible: r.eligible, grant: r.amount, detail: r.detail };
    },
    caleitcYctc: function (a) {
      var agi = a.agi != null ? a.agi : a.annualEarned;
      var cal = I.calcCalEITC(a.annualEarned, agi, a.children);
      var underSix = (a.childrenAges || []).filter(function (x) { return x < 6; }).length;
      var y = I.calcYCTC(a.annualEarned, agi, underSix, cal.amount);
      return { eligible: (cal.amount + y.amount) > 0, caleitc: cal.amount, yctc: y.amount };
    },
    ctc: function (a) {
      // Full CTC value: nonrefundable portion used against computed liability + ACTC.
      // Fixes the v2 seam where only refundable ACTC was stored (understating CTC for
      // households with tax liability, e.g. $75K self-employed family: $4,400 not $3,400).
      var flags = a.mixedStatus
        ? { filerHasSSN: false, spouseHasSSN: false, childrenHaveSSNs: true }
        : { filerHasSSN: true, spouseHasSSN: true, childrenHaveSSNs: true };
      var fs2 = a.adults > 1 ? 'mfj' : (a.children > 0 ? 'hoh' : 'single');
      var r = I.calcCTC(a.earnedAnnual != null ? a.earnedAnnual : a.annualIncome, a.annualIncome, a.children, 0, fs2, 2025, flags);
      return { eligible: (r.nonrefundableUsed + r.actc) > 0, total: r.nonrefundableUsed + r.actc,
               actc: r.actc, nonrefundable: r.nonrefundableUsed };
    }
  };
})();

export const ENGINE = window.ENGINE;
export const EngineAdapter = window.EngineAdapter;
export { ENGINE_PARAMS };
