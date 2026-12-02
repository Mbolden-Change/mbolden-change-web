# The Safety Net Simulator

`/simulator` on mboldenchange.org. The page is built from website components
(`frontend/components/v2/simulator/`) inside the site's normal layout.

This repo is the home of the simulator's model and screens. The Benefits
Engine supplies only the three engine files.

## What lives where

| Path | What it is |
| --- | --- |
| `frontend/lib/simulator/engine/` | `engine.js`, `parameters.json` and `caleitc-table-2025.json`, delivered by the Benefits Engine. **Never edit them by hand.** `simulator/tests/engine-files.test.js` checks their sha256. |
| `frontend/lib/simulator/adapter.js`, `model.js` | The EngineAdapter, households, policy rounds, eligibility and California layer, stability scoring and story generation. Ordinary source files, changed through a normal PR. |
| `frontend/components/v2/simulator/` | The screens. Ordinary source files, changed through a normal PR. |
| `simulator/tests/` | The checks below. |
| `simulator/tests/snapshot/recorded/` | The recorded snapshot: every number and every screen's text on 205 paths through the page. |
| `docs/simulator-refresh/` | The approved mockup (four screens). |

## Checks (run all of them before merging any simulator change)

From the repo root, with the site running (`npm run build && npm start` in
`frontend/`, or a Vercel preview URL):

```sh
node simulator/tests/engine.test.js          # engine rules: 56/56
node simulator/tests/engine-files.test.js    # the three engine files' sha256
node simulator/tests/model.test.js           # household model, California layer and Medi-Cal cutoffs: 53/53
node simulator/tests/snapshot/snapshot.js --url http://localhost:3000/simulator --motion reduce
node simulator/tests/snapshot/snapshot.js --url http://localhost:3000/simulator --motion on
node simulator/tests/keyboard.js http://localhost:3000/simulator
```

The snapshot test plays 205 paths through the page (every preset household in
every region with three choice patterns, California on and off with each
Medi-Cal answer, Build Your Own households and "Previous round") and compares
what the page shows with the recorded snapshot: household cards, the numbers on
each screen, round metrics, the after-confirm panel, tradeoff group counts,
results metrics, Sources numbers and each screen's visible text. The results
screen's generation date is left out. Any difference fails and prints the path,
the screen, the expected value and the actual value. A failed run also writes
`report.json` to `simulator/tests/snapshot/out/` (ignored by git).

Every run also checks the page against itself: the after-confirm panel equals
the next screen, the cut stamp does not move on confirm and the page logs no
console errors.

The snapshot and keyboard tests use the Playwright that `frontend/` already
installs (run `npx playwright install chromium` in `frontend/` once).

## The snapshot rules

The snapshot was recorded from the December 2026 audit build, at a commit
where the website matched the retired reference build with 0 differences on
every path. It is the record of what the page is supposed to show.

- **Numbers.** Any PR that changes a number in the snapshot must include a
  before-and-after table of every changed value, and Minh's approval of those
  numbers, before the snapshot is re-recorded.
- **Copy.** Text changes in the snapshot are listed in the PR for Minh to
  approve.
- **Never re-record the snapshot to make a failing check pass.** A failing
  check means the page changed. Find out why first.

To re-record after Minh approves, on a local production build of the PR's
commit:

```sh
node simulator/tests/snapshot/snapshot.js --record --replace --url http://localhost:3000/simulator
```

Recording refuses to write anything unless the run is clean, then check mode
must pass in both motion modes. Screen text shared by many paths is stored once
per file under `texts`, so a copy change shows as one small diff.

## Refreshing the numbers

1. Replace the engine files in `frontend/lib/simulator/engine/` with the new
   ones from the Benefits Engine (`parameters.json`, the CalEITC table when FTB
   publishes a new one and `engine.js` when the engine itself changed).
2. Update their hashes in `simulator/tests/engine-files.test.js`.
3. Update the expected values in `simulator/tests/model.test.js` by hand from
   the sources.
4. Re-record the snapshot and put the before-and-after table of every changed
   value in the PR for Minh's approval.

Copy that cites the data vintage (for example "Data current as of …") lives in
the components and is edited there, in the same PR.

## Rollback

Revert the merge. As a last resort, restore the old `/simulator` rewrite to
`https://safety-net-simulator.netlify.app`, which is frozen and should never be
deployed to.

## History

- October 2026: the simulator was rebuilt inside the website. Until December
  2026 its calculation code was copied by line number from a reference build
  (`simulator/reference/index.html`) and a harness compared every number on
  both. That arrangement was retired once the snapshot was recorded; the
  reference build and its tools are in git history.
- December 2026 audit fixes. A math audit found that in California mode preset
  households got the regional wage increase while CalFresh, the federal EITC
  and the CTC stayed at their national-income amounts. Parameters did not
  change ("Data current as of" stays October 2026).
  - F-01: in `applyCALayer`, preset households' CalFresh, Medicaid, school
    meals, WIC, LIHEAP, EITC and CTC are recalculated at the
    California-adjusted income and the sub-region's adjusted housing, childcare
    and medical costs. Housing and children's Medicaid stay curated. Custom
    households are not recalculated. When the EITC or CTC amount changes, its
    note switches to a general wording.
  - F-03: in California mode the Medi-Cal cutoffs use the DHCS rounded monthly
    chart through `EngineAdapter.medicalLimits`. National mode is unchanged.
  - F-06: in `engine.js`, a child-only CalWORKs unit with no adult in the home
    uses the exempt payment table. No household on the page reaches this.
  - One added passage in Sources & Methodology describing the recalculation.

## Known behaviour

- Build Your Own appears after one finished simulation, and California can't be
  turned on for a custom household (the toggle lives on the region step, which
  custom households skip, and Start over resets it). Possible future feature:
  a California toggle in the builder.
- Preset households have no `children` count, so on the region step the
  "Children only" Medi-Cal answer and the CalWORKs question don't appear for them.
- Each trajectory point is the stability score at the start of that round (it
  is recorded before the round's penalty).
