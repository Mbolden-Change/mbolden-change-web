/**
 * The policy timeline of the Bay Area Medi-Cal Enrollment Tracker
 * (/medi-cal-tracker): the numbered steps above the slider and their cards.
 * Edit the wording here. The map code (components/v2/tracker/engine.ts) only
 * reads it.
 *
 * m   the month the step sits on, as YYYY-MM
 * d   the date line on the card
 * t   the card's heading
 * b   the card's text
 * ch  the small labels under the text
 * w   an extra sentence after the live number, for one group only
 * f   1 for a step that hasn't happened yet (dashed circle, teal date)
 *
 * Steps are numbered in this order, so keep them sorted by month.
 */
export type TimelineEvent = {
  m: string
  d: string
  t: string
  b: string
  ch: string[]
  w?: Record<string, string>
  f?: 1
}

export const TIMELINE: TimelineEvent[] = [
  {m:'2025-01',d:'January 20, 2025',t:'A new federal administration takes office',b:'This tracker starts here. Every change on the map runs from this month.',ch:[]},
  {m:'2025-06',d:'June 2025',t:'DHCS warns Medi-Cal records may have gone to Homeland Security',b:'DHCS says the federal Medicaid agency (CMS) may have shared Medi-Cal records with Homeland Security. Large immigration raids begin in Los Angeles the same month.',ch:['Announced: June 2025']},
  {m:'2025-07',d:'July 9, 2025',t:'ICE gets access to Medi-Cal names and addresses',b:'CMS opens Medi-Cal member data to ICE for immigration enforcement. Days earlier, the President signed H.R. 1, which cuts federal Medicaid starting in late 2026. The same month, pandemic-era renewal flexibilities end, making renewals harder for every Medi-Cal member.',ch:['Took effect: July 9, 2025'],w:{undoc_children:'From here on, undocumented children’s enrollment falls every month.'}},
  {m:'2025-08',d:'August 2025',t:'A federal court blocks the sharing',b:'A judge pauses ICE use of Medicaid data while California and other states sue.',ch:['Court order: August 2025'],w:{undoc_children:'Enrollment keeps falling anyway.'}},
  {m:'2025-11',d:'November 2025',t:'Homeland Security proposes a new public charge rule',b:'The proposal lets immigration officers weigh Medicaid use when deciding green card applications. Homeland Security finalized it in July 2026.',ch:['Proposed: November 2025','Took effect: September 18, 2026']},
  {m:'2026-01',d:'January 2026',t:'Adult freeze, asset limits and renewed data sharing',b:'On January 1 the state stops most new full-scope enrollment for adults 19 and older without satisfactory immigration status (pregnant people and some former foster youth can still enroll) and brings back asset limits for older adults and people with disabilities. On January 5 a court lets CMS share some data with ICE again (immigration status, address, phone, date of birth and Medi-Cal ID), only about people not lawfully in the U.S.',ch:['Freeze and asset limits: January 1, 2026','Sharing resumes: January 5, 2026']},
  {m:'2026-09',d:'September 2026',t:'Public charge rule takes effect; court protects visa holders',b:'The new public charge rule takes effect September 18. Medicaid received before that date is judged under the old rules. Earlier that month, the court rules that ICE cannot get Medicaid data on people with valid visas.',ch:['Public charge: September 18, 2026','Court ruling: September 2026']},
  {m:'2026-10',d:'October 1, 2026',t:'Federal rules narrow which immigrants qualify',b:'H.R. 1 narrows which lawfully present immigrants, such as refugees and asylees, qualify for federally funded Medi-Cal. California keeps covering them with state-funded full-scope Medi-Cal through June 30, 2027.',ch:['Took effect: October 1, 2026']},
  {m:'2027-01',d:'January 1, 2027',t:'Work rules start for many adults',b:'Adults ages 19 to 64 in the ACA expansion group must show 80 hours a month of work, school or volunteering, unless exempt. If CMS approves California’s plan, no one loses Medi-Cal only for missing the work rules through June 30, 2027. The state has also asked to delay the rules to July 1, 2027.',ch:['Scheduled: January 1, 2027'],f:1},
  {m:'2027-03',d:'March 1, 2027',t:'Renewals every six months',b:'Some adults ages 19 to 64 must renew Medi-Cal every six months instead of once a year. DHCS expects more people to lose coverage over paperwork.',ch:['Scheduled: March 1, 2027'],f:1},
  {m:'2027-07',d:'July 1, 2027',t:'Dental cuts, premiums and the end of the bridge',b:'Full dental coverage ends for adults without satisfactory immigration status (emergency dental stays covered). Monthly premiums of $30 to $50 are scheduled to begin for those ages 19 to 59, with the amount to be set in May 2027. Immigrants who lost federal eligibility in October 2026 move to emergency-only coverage unless they qualify another way. Asset limits for older adults and people with disabilities drop to $21,000.',ch:['Scheduled: July 1, 2027'],f:1},
]

/**
 * The "Latest data" step. It sits on the last month in the data files, so its
 * date moves by itself; the text names the next update.
 */
export const LATEST_STEP = {
  t: 'Where things stand now',
  b: 'This is the most recent month DHCS has published. Click a county or a language to dig in, or keep going to see what\u2019s coming. Our next update is in March 2027.',
  /** The handwritten note on that card (public/medi-cal-tracker/notes/march.png). */
  noteAlt: 'Handwritten note: Back in March (our next update, March 2027)',
}

/**
 * The cards in the yellow "Policy Impacts in 2027" section under the explorer.
 * `step` is the timeline step the card's button opens, counted from 0 in
 * TIMELINE above. The first card is the dark "Already in effect" row.
 */
export type PolicyCard = {
  status: string
  when: string
  title: string
  body: string
  /** The large pull-out line under the text. */
  big?: string
  step: number
}

export const POLICY_HEADING = 'Policy Impacts in 2027'
export const POLICY_INTRO = 'We’ll update this tracker as DHCS publishes new data.'

export const IN_EFFECT: PolicyCard = {
  status: 'Already in effect',
  when: 'Oct 1, 2026',
  title: 'Fewer immigrants qualify for federal Medi-Cal',
  body: 'H.R. 1 narrows which lawfully present immigrants, such as refugees and asylees, qualify for federally funded Medi-Cal. California keeps covering them with state-funded full-scope Medi-Cal through June 30, 2027.',
  step: 7,
}

export const SCHEDULED: PolicyCard[] = [
  {
    status: 'Scheduled',
    when: 'Jan 1, 2027',
    title: 'Work rules for adults',
    body: 'Adults ages 19 to 64 in the ACA expansion group must show 80 hours a month of work, school or volunteering, unless exempt. If CMS approves California’s plan, no one loses Medi-Cal only for missing the work rules through June 30, 2027. The state has also asked to delay the rules to July 1, 2027.',
    big: 'The state budget projects 1.1 million Californians will lose coverage by 2029–30 because of this rule.',
    step: 8,
  },
  {
    status: 'Scheduled',
    when: 'Mar 1, 2027',
    title: 'Renewals every six months',
    body: 'Some adults ages 19 to 64 must renew Medi-Cal twice a year instead of once. DHCS expects more people to lose coverage over paperwork.',
    step: 9,
  },
  {
    status: 'Scheduled',
    when: 'Jul 1, 2027',
    title: 'Dental cuts, premiums and the end of the bridge',
    body: 'Full dental coverage ends for adults without satisfactory immigration status (emergency dental stays covered). Monthly premiums of $30 to $50 are scheduled to begin for those ages 19 to 59, with the amount to be set in May 2027. Immigrants who lost federal eligibility in October 2026 move to emergency-only coverage unless they qualify another way. Asset limits for older adults and people with disabilities drop to $21,000.',
    step: 10,
  },
]
