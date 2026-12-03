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
| `simulator/tests/snapshot/recorded/` | The recorded snapshot: every number and every screen's text on 232 paths through the page. |
| `frontend/next.config.ts` | The response headers, including the Content-Security-Policy that only `/simulator` has. |
| `docs/simulator-refresh/` | The approved mockup (four screens). |

## Checks (run all of them before merging any simulator change)

From the repo root, with the site running (`npm run build && npm start` in
`frontend/`, or a Vercel preview URL):

```sh
node simulator/tests/engine.test.js          # engine rules: 56/56
node simulator/tests/engine-files.test.js    # the three engine files' sha256
node simulator/tests/model.test.js           # household model, California layer, questions, CARE limits, summary, starting score: 187/187
node simulator/tests/snapshot/snapshot.js --url http://localhost:3000/simulator --motion reduce
node simulator/tests/snapshot/snapshot.js --url http://localhost:3000/simulator --motion on
node simulator/tests/keyboard.js http://localhost:3000/simulator
node simulator/tests/a11y.js http://localhost:3000/simulator
node simulator/tests/arrival.js http://localhost:3000
```

The snapshot test plays 232 paths through the page (every preset household in
every region with three choice patterns, California on and off with each
Medi-Cal and CalWORKs answer, Build Your Own households, "Previous round" and
Download Summary) and compares
what the page shows with the recorded snapshot: household cards, the numbers on
each screen, round metrics, the after-confirm panel, tradeoff group counts,
results metrics, Sources numbers and each screen's visible text. The results
screen's generation date is left out. Any difference fails and prints the path,
the screen, the expected value and the actual value. A failed run also writes
`report.json` to `simulator/tests/snapshot/out/` (ignored by git).

Every run also checks the page against itself: the after-confirm panel equals
the next screen, the cut stamp does not move on confirm, the Download Summary
window shows the screen's expense total and starting score, and the page logs
no console errors. A Content-Security-Policy violation is a console error, so
a clean run also means the policy blocks nothing the page needs.

The keyboard test plays two households with the keyboard alone and checks that
focus lands on the heading after every screen change (and after "Previous
round"), that each tradeoff group is one tab stop where the arrow keys move
and select, and that confirmed options are marked `aria-disabled`.

The arrival test starts on the home page and reaches the simulator through a
link, from the search results page and by a route change with no link. Each
time it checks that the `/simulator` document was loaded and carried the
`content-security-policy` header, that leaving loads the next page as a
document without the policy, and that Back and Forward work both ways.

The accessibility test runs axe-core (WCAG 2.1 A and AA rules) on each screen
of the simulator. An automated check finds some barriers, not all of them.

The browser tests use the Playwright that `frontend/` already installs (run
`npx playwright install chromium` in `frontend/` once). They never count as
visits: Vercel Analytics is stubbed, and anything the Google tag would report
is answered inside the test instead of being sent. That holds on production
too.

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

## Response headers and the security policy

`frontend/next.config.ts` sends `X-Content-Type-Options: nosniff` and
`Referrer-Policy: strict-origin-when-cross-origin` on every route, and a
`Content-Security-Policy` on `/simulator` only.

- The page stays statically rendered, so the policy has no per-request nonce
  and keeps `'unsafe-inline'` for scripts and styles. It limits where scripts,
  styles, fonts, images, frames and network requests may come from or go to,
  and blocks plugins, `<base>` changes, form posts to other sites and framing
  by other sites. It does not stop an injected inline script; escaping every
  value (as the summary does) is what prevents that.
- The policy lists the hosts the page really uses: Google Analytics and
  Google's ad measurement, the Sanity image CDN and the footer's Candid seal.
  When the header or footer starts loading something from a new host, add it
  in `next.config.ts`, or it will be blocked on `/simulator` only. The
  snapshot run will show it as a console error.
- A policy belongs to the document it arrived with, so the simulator is
  always entered and left by a full page load.
  - Arriving: `SimulatorLinks.jsx`, rendered once in `frontend/app/layout.tsx`,
    lets the browser follow every same-site link to `/simulator` as a normal
    navigation. If the simulator is ever reached another way, it reloads once
    on mount (`useDocumentLoadOnArrival` in `Simulator.jsx`).
  - Leaving: `useFullPageLoadWhenLeaving` in `Simulator.jsx`; otherwise the
    next page would inherit the policy and lose its embeds.
  - `simulator/tests/arrival.js` checks both directions.
- Preview deployments also allow Vercel's comment toolbar.

## Screens loaded on demand

A first-time visitor needs only the intro, the household list, the region
step, the household intro and the rounds. Build Your Own and the results
screen (with Sources) are separate downloads (`useOnDemand` in `ui.jsx`). Each
is fetched a screen ahead (the results screen once a household is chosen,
Build Your Own once a simulation is finished), so it is already there when it
is shown and renders in the same frame, with no blank flash.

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

- December 2026 code audit fixes: Download Summary used a Build Your Own
  household's regional expenses twice and printed the baseline instead of the
  starting score (C-06); a hidden income source could shape a Build Your Own
  household's benefits (C-07); summary text is escaped (C-01); response
  headers (C-13); keyboard, screen reader and contrast fixes (C-02 to C-05,
  C-12); builder edge inputs (C-11); the "Children only" Medi-Cal answer and
  the CalWORKs question became reachable once presets carried their own
  composition (C-08); CARE income limits moved to the June 2026 to May 2027
  schedule.

## Known behaviour

- Build Your Own appears after one finished simulation, and California can't be
  turned on for a custom household (the toggle lives on the region step, which
  custom households skip, and Start over resets it). Possible future feature:
  a California toggle in the builder.
- "No one enrolled" means no child is enrolled either: for the Ramirez family
  the answer removes the children's Medicaid row, and the Medicaid cuts round
  then does not apply. "Children only" keeps the row. On "No one enrolled"
  the household intro's note also drops children's Medicaid from the list of
  what the family receives.
- In California mode the run starts a few points above the household's
  baseline (the California bonus). The household intro's "Household Stability"
  callout, the "starts at NN% stability" sentence in the note under it and the
  results chart all show that starting score. The Ramirez family's note has no
  such sentence.
- In California mode, when no child in the family is enrolled in Medi-Cal (the
  Ramirez or Chen family with "No one enrolled"), the run starts 8 points
  lower (`uninsuredChildrenPenalty` in `model.js`, Minh's decision of December
  2, 2026). Eight is the cost of the "skip preventive care and checkups"
  tradeoff, and `model.test.js` keeps the two equal. The penalty is taken once,
  at the start. The household intro's stability callout then adds one sentence
  saying so. National mode and every other answer are unchanged.
- Each trajectory point is the stability score at the start of that round (it
  is recorded before the round's penalty).
