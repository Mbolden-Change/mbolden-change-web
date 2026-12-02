/**
 * The paths the snapshot test plays (simulator/tests/snapshot/snapshot.js).
 */
'use strict';

const PRESETS = [
  'Maria — Single Mother',
  'James & Dorothy — Retired Couple',
  'The Johnsons — Working Family',
  'The Ramirez Family — Mixed-Status Family',
  'The Chen Family — Fully Undocumented',
  'The Carters — Self-Employed Family',
];
const NATIONAL = ['Rural / Small Town', 'Southern Metro', 'Midwest Metro', 'National Average', 'Northeast Metro', 'Western Metro', 'High-Cost Metro'];
const CA_REGIONS = ['Bay Area', 'Central Valley'];
const PATTERNS = ['first', 'last', 'alternating'];

// On the region step, with California on, the page asks mixed-status and
// undocumented households about Medi-Cal (three answers; unanswered is a
// fourth path) and asks the mixed-status household about CalWORKs.
const MEDI_CAL = {
  unanswered: [],
  all: ['Yes — whole family enrolled'],
  none: ['No one enrolled'],
  'children only': ['Children only — parents did not apply'],
};
const CALWORKS = {
  yes: ['Yes — receiving a child-only grant'],
  no: ["No — never applied (most don't)"],
};

function caAnswerSets(household) {
  if (!/Ramirez|Chen/.test(household)) return [{ key: 'no questions', answers: [] }];
  const sets = Object.entries(MEDI_CAL).map(([m, a]) => ({ key: `medi-cal ${m}`, answers: a }));
  if (/Ramirez/.test(household)) sets.push(...Object.entries(CALWORKS).map(([m, a]) => ({ key: `calworks ${m}`, answers: a })));
  return sets;
}

const BUILDERS = [
  { key: '1 adult, 1 child, $1,500', adults: 1, children: 1, income: 1500, status: 'citizen' },
  { key: '2 adults, 3 children, $2,200, mixed-status', adults: 2, children: 3, income: 2200, status: 'mixed' },
  { key: '2 adults, 2 children, $6,250', adults: 2, children: 2, income: 6250, status: 'citizen' },
  { key: '1 adult, no children, $1,200', adults: 1, children: 0, income: 1200, status: 'citizen' },
  // Not in the spec's list: covers the high-income "About this household" step.
  { key: '1 adult, no children, $12,000 (high-income step)', adults: 1, children: 0, income: 12000, status: 'citizen', gate: true },
  // A region other than the default, and Download Summary at the end: the summary's
  // expense total and starting score must equal the screen's.
  { key: '2 adults, 2 children, $2,000, High-Cost Metro', adults: 2, children: 2, income: 2000, status: 'citizen', region: 'High-Cost Metro', patterns: ['first'], summary: true },
  // Adults 65+ set to 1, Social Security chosen, then adults 65+ set back to 0:
  // the hidden income source must not shape the benefits.
  { key: '2 adults, 2 children, $2,000, adults 65+ set to 1 (Social Security) then back to 0', adults: 2, children: 2, income: 2000, status: 'citizen', over65ThenBack: true, patterns: ['first'] },
];

function buildPaths() {
  const paths = [];
  for (const household of PRESETS) {
    for (const region of NATIONAL) for (const pattern of PATTERNS) paths.push({ id: `${household} | ${region} | CA off | ${pattern}`, group: household + ' national', household, region, ca: false, pattern });
    for (const region of CA_REGIONS)
      for (const set of caAnswerSets(household))
        for (const pattern of PATTERNS)
          paths.push({ id: `${household} | ${region} | CA on, ${set.key} | ${pattern}`, group: household + ' CA', household, region, ca: true, answers: set.answers, pattern });
  }
  for (const b of BUILDERS) {
    const patterns = b.patterns || (b.gate ? ['first'] : PATTERNS);
    for (const pattern of patterns)
      paths.push({ id: `Build Your Own: ${b.key} | CA off | ${pattern}${b.summary ? ' | with Download Summary' : ''}`, group: 'builder ' + b.key, builder: b, expectGate: !!b.gate, pattern, summary: !!b.summary });
  }
  // Download Summary for a California preset: the starting score there is not the household's baseline.
  paths.push({ id: 'Maria — Single Mother | Bay Area | CA on, no questions | first | with Download Summary', group: 'summary Maria CA', household: 'Maria — Single Mother', region: 'Bay Area', ca: true, answers: [], pattern: 'first', summary: true });
  // "Previous round": go back from round 3 and play on (not in the spec's list; covers the feature).
  for (const [household, region, ca, answers] of [
    ['Maria — Single Mother', 'National Average', false, []],
    ['The Ramirez Family — Mixed-Status Family', 'Bay Area', true, ['No one enrolled']],
    ['The Chen Family — Fully Undocumented', 'Central Valley', true, ['Yes — whole family enrolled']],
  ])
    for (const pattern of ['last', 'alternating'])
      paths.push({ id: `${household} | ${region} | CA ${ca ? 'on' : 'off'} | ${pattern} | with Previous round`, group: 'previous ' + household, household, region, ca, answers, pattern, goBack: true });
  return paths;
}

module.exports = { buildPaths };
