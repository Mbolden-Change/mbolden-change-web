# Bay Area Medi-Cal Enrollment Tracker: data and timeline

Everything the tracker page (`/medi-cal-tracker`) and the homepage tracker block
read lives in this folder. The map code in `components/v2/tracker/` does not
change for a data update.

## Which file feeds which view

| File | Feeds |
|---|---|
| `series.json` | The **Undocumented** view (children and adults), the "all other children" comparison line, and the homepage block's map (`undoc_children` for Santa Clara, San Mateo, San Francisco and Alameda). Areas: Four counties, the four counties, Statewide. |
| `lang.json` | The **By language** view: all residents and each language, same areas. |
| `bay-geo.json` | County shapes for the tracker map and the homepage map. Changes only if the map does. |
| `timeline.ts` | The numbered policy steps and their cards (`TIMELINE`), the "Latest data" card (`LATEST_STEP`) and the yellow "Policy Impacts in 2027" cards. |
| `notes.ts` | The handwritten notes: image files in `public/medi-cal-tracker/notes/`. |
| `help-languages.ts` | The "Worried about your own Medi-Cal?" box in Spanish, Vietnamese and Chinese, with a `reviewed` switch per language. The live site offers only reviewed languages; Vercel previews offer all of them. English lives in `components/v2/tracker/TrackerHelp.tsx`. |

The components import these files, so there is one copy of the data. The
homepage block loads `series.json` and `bay-geo.json` only when it is close to
the screen.

## Quarterly update

The DHCS builds are done in Cowork. In this repo:

1. Replace `series.json` and `lang.json` (same shape: `months` as `YYYY-MM`,
   one array per series, `null` for a month DHCS hasn't published).
2. The "latest data" month comes from the last month in each file. The slider's
   "Latest data" marker, the map and the homepage block move by themselves.
3. Update `timeline.ts`: new or changed policy steps, the "Next update" month
   in `LATEST_STEP`, and the 2027 cards.
4. Update the words that name numbers or dates. They are plain copy, not read
   from the data:
   - `components/v2/tracker/MediCalTracker.tsx`: the "What We're Seeing"
     bullets and date range, the footnote under the explorer, the About
     pop-up's sources paragraph and "Next update".
   - The homepage block's Body in Studio ("down 32.5% through August 2026").
5. Re-make the share image with the site running locally:
   `node scripts/medi-cal-tracker-share.mjs` (writes
   `public/medi-cal-tracker/share.png`).
6. Run `npx jest content/medi-cal-tracker` and check the page.

The slider ends at July 2027 (`TL` in `components/v2/tracker/engine.ts`).
Extend it when the timeline needs later months.
