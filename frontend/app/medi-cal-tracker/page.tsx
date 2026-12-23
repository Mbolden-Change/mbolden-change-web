import type {Metadata} from 'next'
import MediCalTracker from '@/components/v2/tracker/MediCalTracker'
import {offeredHelpLanguages} from '@/content/medi-cal-tracker/help-languages'
import {openGraphFor, twitterFor} from '@/lib/siteMetadata'

const TITLE = 'Bay Area Medi-Cal Enrollment Tracker'
const SHARE_TITLE = 'Bay Area Medi-Cal Enrollment Tracker (beta) | mBOLDen Change'
const DESCRIPTION =
  'Track Medi-Cal enrollment in Santa Clara, San Mateo, San Francisco and Alameda counties since January 2025, by language and for undocumented children and adults, alongside the federal and state policy changes. A beta public-education tool from mBOLDen Change.'
// The shorter line shown when the link is shared. Search engines get DESCRIPTION.
const SHARE_DESCRIPTION =
  'Who is losing Medi-Cal in the Bay Area? Explore enrollment by county, language and immigration status since January 2025.'
// The map at the latest month. Re-made with each data update (see content/medi-cal-tracker/README.md).
const SHARE_IMAGE = {
  url: '/medi-cal-tracker/share.png',
  width: 1200,
  height: 630,
  alt: 'Map of Santa Clara, San Mateo, San Francisco and Alameda counties shaded by change in Medi-Cal enrollment since January 2025',
}

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: openGraphFor({title: SHARE_TITLE, description: SHARE_DESCRIPTION, path: '/medi-cal-tracker', image: SHARE_IMAGE}),
  twitter: twitterFor({title: SHARE_TITLE, description: SHARE_DESCRIPTION, image: SHARE_IMAGE}),
}

/** The Bay Area Medi-Cal Enrollment Tracker. Its numbers and timeline live in content/medi-cal-tracker. */
export default function MediCalTrackerPage() {
  // Decided here, on the server, so the live site is never sent a translation that hasn't been reviewed.
  return <MediCalTracker helpLanguages={offeredHelpLanguages()} />
}
