import type {Note} from '@/components/v2/tracker/engine'

/**
 * The handwritten notes on the tracker: image files in
 * public/medi-cal-tracker/notes/, with each file's size in pixels.
 *
 * The approved build looks for a note called "speeds" beside July 2025 on the
 * undocumented children chart and has none, so that note never shows.
 * starts.png is in the folder and is not used.
 */
const note = (file: string, w: number, h: number): Note => ({src: `/medi-cal-tracker/notes/${file}.png`, w, h})

export const NOTES: Record<string, Note | undefined> = {
  still: note('still', 391, 110),
  slower: note('slower', 473, 110),
  everyone: note('everyone', 601, 110),
  march: note('march', 472, 110),
}
