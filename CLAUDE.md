# mBOLDen Change web: standing rules

This repo ships the production mboldenchange.org site: Next.js in `frontend/`,
Sanity Studio in `studio/` (project `noi7r9zo`). These rules apply to every
session. `.cursor/rules/` holds the same codebase rules for Cursor.

## Workflow and approvals

- Work on a branch, never directly on `main`. Pull the latest `main` first.
  Bobby (GitHub `bnaluz`) may also commit to `main`.
- Every change goes: PR → Vercel preview link → Minh's explicit approval →
  merge → check on production.
- Never merge without Minh's approval in the chat.
- Minh is the only approver. Never request other reviewers or wait on anyone
  else's review.
- Previews sit behind Vercel's team login. Run checks on a local production
  build of the same commit (`npm run build && npm start` in `frontend/`), and
  send Minh the preview link to review herself.
- Report back with: branch, PR link, preview link, a plain-language summary, a
  checks table and any decisions needed from Minh.

## Content and data

- Content edits in the Sanity `production` dataset (copy, images, logos,
  cards, banners) are allowed only with Minh's explicit approval of that
  specific change, and only through the Sanity connector when it's enabled for
  the session. Without the connector, use a Sanity write token from the
  environment's network secrets, which Minh adds herself. Never ask for a
  token in chat.
- Before any production edit, list the exact document and field, with the old
  and new values.
- Make the change as a draft and show Minh. Publish only after she approves.
- Keep existing alt text and wording unless Minh gave new text.
- Never delete documents. Unpublish instead.
- After publishing, check the live page.
- Use `development` for test content.
- Schema changes and new block types still go through a PR. Deploy schema
  changes only as part of an approved PR.
- Never commit secrets or put them in environment variables. Keys go in the
  environment's network secrets, and never get printed.
- Never link the Document Retention & Destruction Policy publicly.
- Never publish the original TCPP report. Only
  `TCPP-Alum-Rock-Partner-Report-PUBLIC.pdf` is public.
- No identifying details for Project Empower participants.
- Don't mention immigration detention in Safety Net Simulator public copy.

## Copy and voice

- Minh's copy stays verbatim. Change only what has to change.
- No Oxford commas. Write the name as mBOLDen (never Mbolden or MBOLDEN).
- mBOLDen is national: never "based in Palo Alto."
- First-person plural ("we / our"). Partners and communities, not
  beneficiaries or clients. Active verbs.
- Keep headline capitalization exactly as Minh wrote it (most site headlines
  are title case).
- No emoji, except `📄` before PDF download links on statement pages.

## Design

- Read `design-system/README.md` (and `design-system/SKILL.md`) before UI work.
- Use the `--brand-*` tokens from `frontend/app/globals.css` and
  `frontend/app/design-tokens.scss`, never hard-coded hex values.
- Left-aligned body text, color blocking between sections, cream `#F8EFE0`
  (`--brand-creamy-beige`) behind long reading text.
- Keep the tilted-parallelogram identity: logo tilts `-6.5°`, primary buttons
  skew `-10.25deg` with the clip-path polygon. Sharp corners on new cards.
- Archivo Narrow 700 for headlines, Roboto for body.
- No generic flat-vector or stock illustrations of people. Use Minh's
  commissioned painted or ink illustrations, real photography, or solid
  placeholders.
- Hover effects belong on clickable things; a clickable card's image may push
  in. Scroll and entrance motion is welcome. Everything respects
  `prefers-reduced-motion`.
- CSS modules only (no Tailwind or styled-components). Check
  `frontend/components/blocks/` and `frontend/components/v2/blocks/` before
  adding a component.
- After editing `globals.css`, `design-tokens.scss` or
  `frontend/styles/_variables.scss`, run `node design-system/scripts/sync-tokens.mjs`
  to regenerate `design-system/colors_and_type.css` (`--check` reports drift).

## Sanity blocks and schema

- New blocks: schema first (`studio/schemaTypes/`), then the GROQ query in
  `frontend/sanity/lib/queries.ts` (project `reference->{ _type, slug }` for
  `internalOrExternalLink`), then types, then the component.
- After any Sanity schema change, run `npm run typegen` (in `studio/`).
- Sanity stores two copies of the schema. The Sanity connector checks edits
  against the Studio-deployed copy, not the legacy `_.schemas.default` one. The
  `deploy-studio` workflow writes both from the same build
  (`studio/scripts/syncStudioSchemaCopy.ts` writes the Studio-deployed copy) and
  fails if they differ. If the connector rejects a field that exists in the
  code, check that workflow's last run first.

## Safety Net Simulator (`/simulator`)

`simulator/README.md` is authoritative for this section.

- This repo is the home of the simulator's model
  (`frontend/lib/simulator/adapter.js`, `model.js`) and screens
  (`frontend/components/v2/simulator/`). They are ordinary source files,
  changed through a normal PR.
- The Benefits Engine supplies only the three engine files in
  `frontend/lib/simulator/engine/` (`engine.js`, `parameters.json`,
  `caleitc-table-2025.json`). Never edit them by hand.
- Any change touching the simulator must pass all of these before Minh sees a
  preview (commands in `simulator/README.md`):
  - the engine tests (`node simulator/tests/engine.test.js`)
  - the engine files test (`node simulator/tests/engine-files.test.js`)
  - the model test (`node simulator/tests/model.test.js`)
  - the snapshot test (`node simulator/tests/snapshot/snapshot.js`), run with
    `--motion on` and with `--motion reduce`: 0 differences required
  - the keyboard test (`node simulator/tests/keyboard.js`)
  - the accessibility test (`node simulator/tests/a11y.js`)
  - the arrival test (`node simulator/tests/arrival.js`)
- `/simulator` is the only route with a Content-Security-Policy
  (`frontend/next.config.ts`). When the header or footer loads something from
  a new host, add the host there. Don't add a policy to other routes without
  a review of their embeds.
- Numbers: any PR that changes a number in the snapshot must include a
  before-and-after table of every changed value and Minh's approval of those
  numbers before the snapshot is re-recorded. Never re-record the snapshot to
  make a failing check pass.
- Copy: text changes in the snapshot are listed in the PR for Minh to approve.
- Numbers refreshes: replace the engine files, update their hashes in
  `engine-files.test.js`, update the `model.test.js` expectations by hand from
  the sources, then re-record the snapshot with the before-and-after table.
- Rollback: revert the merge. As a last resort, restore the old `/simulator`
  rewrite to `https://safety-net-simulator.netlify.app`, which is frozen and
  should never be deployed to.

## Vercel build skipping (dev and Storybook projects)

`scripts/vercel-ignore-build.sh` is the "Ignored Build Step" for two of the
three Vercel projects. It decides whether a push is worth a build.

- Vercel's rule: exit 0 = skip the build, exit 1 = build. The script fails
  safe: on any error or doubt it builds. It prints one line with the rule that
  decided, which shows in the Vercel build log.
- `mbolden-storybook` runs it with `storybook`: build only when the push
  changed a path in `STORYBOOK_PATHS` since the last successful deployment of
  that branch (`VERCEL_GIT_PREVIOUS_SHA`).
  A new branch has no earlier
  deployment, so it is compared with the commit where it left `main` (the
  merge-base with `origin/main`). If `main` can't be fetched, it builds.
- `mbolden-change-web-dev` runs it with `dev`: build only for pushes to `main`.
- `mbolden-change-web` (production) never runs it. It builds every push,
  including PR previews. Never wire the script to it and never add an
  `ignoreCommand` to a `vercel.json`.
- The command is set per project in the Vercel dashboard (Settings → Build and
  Deployment → Ignored Build Step), not in the repo. Vercel runs it from the
  project's Root Directory, so with Root Directory `frontend` the command is
  `bash ../scripts/vercel-ignore-build.sh <role>`.
- When the folder layout changes (Storybook config moves, stories import from
  a new top-level folder, a new config file affects the Storybook build), update
  `STORYBOOK_PATHS` in the script and the fake repo in
  `scripts/vercel-ignore-build.test.sh`. A trailing slash means a whole folder.
  When unsure, add the path: an extra build is cheaper than a wrong skip.
- After any change to the script, run `bash scripts/vercel-ignore-build.test.sh`
  and put the output in the PR.
