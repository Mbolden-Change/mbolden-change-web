'use client'

import {useEffect, useRef} from 'react'
import {Noto_Sans_Khmer} from 'next/font/google'
import classNames from 'classnames'
import series from '@/content/medi-cal-tracker/series.json'
import lang from '@/content/medi-cal-tracker/lang.json'
import geo from '@/content/medi-cal-tracker/bay-geo.json'
import {NOTES} from '@/content/medi-cal-tracker/notes'
import {
  IN_EFFECT,
  LATEST_STEP,
  POLICY_HEADING,
  POLICY_INTRO,
  SCHEDULED,
  TIMELINE,
} from '@/content/medi-cal-tracker/timeline'
import {createTrackerEngagement, createTrackerHelpClick, trackTrackerLens, trackTrackerStep} from '@/lib/analytics'
import {mountTracker, type LangData, type SeriesData} from './engine'
import styles from './MediCalTracker.module.scss'

// Only for the Khmer name in the language list (ខ្មែរ). Served from this
// site and downloaded only by browsers that show that row.
const khmer = Noto_Sans_Khmer({subsets: ['khmer'], weight: ['400'], variable: '--font-khmer', display: 'swap', preload: false})

const MediCal = () => <span style={{whiteSpace: 'nowrap'}}>Medi-Cal</span>
const Beta = () => <span className="beta">Beta</span>

// The Health Consumer Alliance page that holds the 2027 changes and the current privacy guide with its translations.
const HCA_CHANGES = 'https://healthconsumer.org/medi-cal-changes-and-what-you-need-to-know/'

/**
 * The Bay Area Medi-Cal Enrollment Tracker (/medi-cal-tracker). This renders
 * the page's words; engine.ts draws the map, timeline and county panel into
 * it. The copy matches the approved build word for word.
 */
export default function MediCalTracker() {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = root.current
    if (!el) return
    // Google Analytics: one tracker_engaged for this page view.
    const engagement = createTrackerEngagement()
    // And one tracker_help_click, the first time a link in the help box is clicked.
    const helpClick = createTrackerHelpClick()
    const onClick = (event: MouseEvent) => {
      engagement.click(event.target)
      helpClick(event.target)
    }
    el.addEventListener('click', onClick)
    const unmount = mountTracker(el, {
      series: series as SeriesData,
      lang: lang as LangData,
      geo,
      timeline: TIMELINE,
      latestStep: LATEST_STEP,
      notes: NOTES,
      onStep: (step) => {
        trackTrackerStep(step)
        engagement.step(step)
      },
      onLens: trackTrackerLens,
    })
    return () => {
      el.removeEventListener('click', onClick)
      unmount()
    }
  }, [])

  return (
    <div ref={root} className={classNames(styles.root, khmer.variable)}>
      <noscript>
        <p className="nojs">This tracker needs JavaScript to show the map and charts.</p>
      </noscript>
      <main id="home">
        <header className="band top">
          <div className="wrap">
            <div className="kick">
              mBOLDen Change · Bay Area Medi-Cal Enrollment Tracker
              <Beta />
            </div>
            <h1>
              Who is losing <MediCal /> in the Bay Area?
            </h1>
            <p className="dek">
              Use the arrows to walk through what happened in Santa Clara, San Mateo, San Francisco and Alameda counties, or click
              anything that catches your eye.
            </p>
          </div>
        </header>

        {/* Always on the page, above the explorer: not a pop-up and not dismissible. */}
        <section className="help" aria-labelledby="help-h">
          <div className="wrap">
            <h2 id="help-h">
              Worried about your own <MediCal />?
            </h2>
            <p>
              The Health Consumer Alliance offers free legal help to people trying to get or keep their coverage. Call{' '}
              <a href="tel:+18888043536" data-tracker-help style={{whiteSpace: 'nowrap'}}>
                888-804-3536
              </a>{' '}
              or{' '}
              <a href={HCA_CHANGES} target="_blank" rel="noopener noreferrer" data-tracker-help>
                read what’s changing in 2027
              </a>
              . If you’re worried about immigration status, start with their{' '}
              <a href={HCA_CHANGES} target="_blank" rel="noopener noreferrer" data-tracker-help>
                privacy guide for immigrants on <MediCal />
              </a>
              .
            </p>
          </div>
        </section>

        <section className="stage" id="explore" aria-label="Interactive enrollment explorer">
          <div className="wrap">
            <div className="bar1">
              <div className="ctrls">
                <div className="seg" id="mode" role="group" aria-label="Choose a view">
                  <button data-m="lang" aria-pressed="true">
                    By language
                  </button>
                  <button data-m="undoc" aria-pressed="false">
                    Undocumented
                  </button>
                </div>
                <div className="seg" id="grp" role="group" aria-label="Choose a group" hidden>
                  <button data-g="undoc_children" aria-pressed="true">
                    Children
                  </button>
                  <button data-g="adult_expansion" aria-pressed="false">
                    Adults
                  </button>
                </div>
              </div>
            </div>

            <div className="tl">
              <div className="nav">
                <div className="navb">
                  <button className="play" id="prev" aria-label="Previous step">
                    <svg viewBox="0 0 24 24">
                      <path d="M15 4l-8 8 8 8" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  <button className="play" id="next" aria-label="Next step">
                    <svg viewBox="0 0 24 24">
                      <path d="M9 4l8 8-8 8" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                </div>
                <div className="stepl" id="stepl" />
              </div>
              <div className="track" id="track">
                <div className="ticks" id="ticks" />
                <input type="range" id="rng" min="0" step="1" defaultValue="0" aria-label="Month" />
                <div className="now" id="now">
                  <span className="nowl">Latest data</span>
                </div>
                <div className="axis" id="axis" />
              </div>
            </div>

            <div className="grid">
              <div className="mapbox" id="mapbox">
                <svg
                  id="map"
                  role="group"
                  aria-label="Map of Santa Clara, San Mateo, San Francisco and Alameda counties shaded by change in Medi-Cal enrollment. Select a county for its numbers."
                />
                <div className="legend">
                  <div id="lgt">Change since January 2025</div>
                  <div className="ramp" id="ramp" />
                  <div className="rl">
                    <span>0% or up</span>
                    <span id="lmid">−20%</span>
                    <span id="lmax">−40%</span>
                  </div>
                </div>
                <div className="toast" id="toast" role="status" aria-live="polite" />
                <div className="tip" id="tip" />
              </div>

              <div className="panel" id="panel">
                <div>
                  <div className="pname" id="pname">
                    Bay Area residents on Medi-Cal
                  </div>
                  <div className="pmonth" id="pmonth" />
                  <button className="allc" id="allc" hidden>
                    ← Back to all four counties
                  </button>
                </div>
                <div className="kpis">
                  <div className="kpi">
                    <div className="n" id="kN">
                      0
                    </div>
                    <div className="l" id="kNl">
                      enrolled
                    </div>
                  </div>
                  <div className="kpi">
                    <div className="c" id="kC">
                      0%
                    </div>
                    <div className="l" id="kCl">
                      since January 2025
                    </div>
                  </div>
                </div>
                <div className="spark">
                  <svg id="spark" aria-hidden="true" />
                </div>
                <div className="cmp" id="cmp" />
                <div className="rhint" id="rhint" />
                <div className="rank" id="rank" />
              </div>
            </div>

            <p className="caveat">
              Counts show net change: people join and leave Medi-Cal for many reasons, including renewals, income changes, moving and
              turning 19. The timeline shows when policies happened, not proof of what caused each change. DHCS marks language and
              all-children counts from November 2025 as preliminary; recent months can change as DHCS processes late enrollments.
              Striped months: not yet published. Language: the primary language DHCS records for each member, which says nothing about
              immigration status. Undocumented children and adults: people in state-funded full-scope Medi-Cal because of their
              immigration status. Most are undocumented; the adult count also includes some lawfully present immigrants. October 2025
              is missing from DHCS’s current language and all-children files.
            </p>
          </div>
        </section>

        {/* A plain link, so the simulator loads as its own document and gets its security policy. */}
        <div className="onward">
          <div className="wrap">
            <a href="/simulator">See what cuts do to one family’s budget</a>
          </div>
        </div>

        <section className="band sofar" id="sofar">
          <div className="wrap">
            <h2>What We’re Seeing</h2>
            <div className="two">
              <div className="col colLang">
                <h3>All Bay Area residents on Medi-Cal, by language</h3>
                <div className="sub">January 2025 to August 2026 · Santa Clara, San Mateo, San Francisco and Alameda counties</div>
                <ul>
                  <li>Enrollment fell 10.9% across all languages. English speakers fell 9.4%.</li>
                  <li>Spanish speakers fell 16.3%, the most of the five largest language groups.</li>
                  <li>Vietnamese, Cantonese and Mandarin speakers fell more slowly than English speakers: 6.5% to 7.6%.</li>
                  <li>
                    Smaller groups vary: Portuguese speakers fell 19.2%, Russian 14.0%, Tagalog 11.2%, Cambodian 8.8%, Korean 5.3%, Farsi
                    4.7% and Arabic 4.2%.
                  </li>
                </ul>
                <button className="go" data-go="lang:Everyone">
                  Explore by language
                </button>
              </div>
              <div className="col colUndoc">
                <h3>Undocumented Bay Area residents on Medi-Cal, by age</h3>
                <div className="sub">January 2025 to August 2026 · Santa Clara, San Mateo, San Francisco and Alameda counties</div>
                <ul>
                  <li>Undocumented children fell 32.5%. All other children fell 5.7%.</li>
                  <li>
                    Their enrollment dipped about 1% in the first half of 2025, then fell every month from July 2025 on. No eligibility
                    rule for children changed in this period. The counts can’t show why: some children turned 19 and moved to adult
                    coverage, and renewals got harder for everyone in July 2025.
                  </li>
                  <li>
                    Adults in state-funded coverage, most of them undocumented, fell 29.6%. Most of that drop came after the January
                    2026 enrollment freeze.
                  </li>
                </ul>
                <button className="go" data-go="undoc:undoc_children">
                  Explore undocumented
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="band yel" id="coming">
          <div className="wrap">
            <h2>{POLICY_HEADING}</h2>
            <p>{POLICY_INTRO}</p>
            <div className="now26">
              <div>
                <span className="st2">{IN_EFFECT.status}</span>
                <div className="when2">{IN_EFFECT.when}</div>
              </div>
              <div>
                <h3>{IN_EFFECT.title}</h3>
                <p>{IN_EFFECT.body}</p>
              </div>
              <button data-ev={IN_EFFECT.step}>See it on the timeline</button>
            </div>
            <div className="coming">
              {SCHEDULED.map((card) => (
                <div className="cm" key={card.step}>
                  <span className="st">{card.status}</span>
                  <div className="when">{card.when}</div>
                  <h3>{card.title}</h3>
                  <p>{card.body}</p>
                  {card.big && <div className="big">{card.big}</div>}
                  <button data-ev={card.step}>See it on the timeline</button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* The tracker's own closing line. The site footer follows it. */}
        <div className="foot">
          <div className="wrap">
            <span>
              This tracker is in beta. Share your feedback at <a href="mailto:info@mboldenchange.org">info@mboldenchange.org</a>.
            </span>
            <span>
              <a href="#about">About this tracker and its sources</a>
            </span>
          </div>
        </div>
      </main>

      <div className="ov" id="about" hidden role="dialog" aria-modal="true" aria-labelledby="abt">
        <div className="md">
          <button className="mx" id="mclose" aria-label="Close">
            ×
          </button>
          <h2 id="abt">
            About this tracker
            <Beta />
          </h2>
          <p>
            We built this tracker from public data. It’s currently in beta and will continue evolving, so if you have feedback or want
            to help us improve it, please reach out via email: <a href="mailto:info@mboldenchange.org">info@mboldenchange.org</a>.
          </p>
          <h3>Terms</h3>
          <p>
            <b>DHCS</b> is California’s Department of Health Care Services, which runs Medi-Cal. <b>CMS</b> is the federal Centers for
            Medicare &amp; Medicaid Services. <b>H.R. 1</b> is the 2025 federal budget law that cuts Medicaid.{' '}
            <b>Satisfactory immigration status</b> is the status federal Medicaid requires; California covers some people without it
            using state funds.
          </p>
          <h3>Sources and method</h3>
          <p>
            Analysis by mBOLDen Change. Language: DHCS, Medi-Cal Certified Eligibles by Primary Language. Undocumented children: DHCS,
            SB 75 Full Scope Medi-Cal for All Children Enrollment. All other children: DHCS, Medi-Cal Certified Eligibles by Age Group
            (ages 0 to 18), minus SB 75 children. Adults: DHCS, Medi-Cal Adult Full Scope Expansion Programs (ages 19 to 25, 26 to 49
            and 50 and up). All files come from the California Health and Human Services Open Data Portal, latest versions as of
            December 9, 2026. Language counts end in August 2026 because DHCS pulled its September and October 2026 counts on October
            7, 2026, before most enrollments for those months were processed. DHCS did not publish October 2025 counts by language or age group; dashed segments on the chart bridge that month. Punjabi and Hindi are not shown because DHCS began
            reporting them separately in July 2025. Groups under 100 people are left out of the language list. Policy dates come from
            DHCS, the state budget, the Federal Register and federal court records. Statewide figures sum California’s 58 counties;
            DHCS suppresses some small-county cells, so statewide language totals may run slightly low.
          </p>
          <ul>
            <li>
              <a href="https://data.chhs.ca.gov/dataset/sb-75-full-scope-medi-cal-for-all-children-enrollment">
                SB 75 Full Scope Medi-Cal for All Children Enrollment
              </a>
            </li>
            <li>
              <a href="https://data.chhs.ca.gov/dataset/medi-cal-adult-expansion">Medi-Cal Adult Full Scope Expansion Programs</a>
            </li>
            <li>
              <a href="https://data.chhs.ca.gov/dataset/medi-cal-certified-eligibles-with-demographics-by-month">
                Medi-Cal Certified Eligibles by Month with Demographics (age and primary language)
              </a>
            </li>
            <li>
              <a href="https://www.dhcs.ca.gov/medi-cal/help/medi-cal-changes/">DHCS: Medi-Cal changes and dates</a>
            </li>
            <li>
              <a href="https://www.dhcs.ca.gov/tracking-federal-impact-medi-cal-eligibility/">
                DHCS: Tracking federal impact on Medi-Cal eligibility (October 2026 changes, work rules, hold harmless)
              </a>
            </li>
            <li>
              <a href="https://ebudget.ca.gov/2026-27/pdf/Enacted/BudgetSummary/HealthandHumanServices.pdf">
                California 2026–27 Enacted Budget: Health and Human Services (1.1 million work-rule disenrollments by 2029–30)
              </a>
            </li>
            <li>
              <a href="https://www.federalregister.gov/documents/2026/07/20/2026-14539/public-charge-ground-of-inadmissibility">
                Federal Register: Public Charge Ground of Inadmissibility final rule (effective September 18, 2026)
              </a>
            </li>
            <li>
              <a href="https://www.chcf.org/resource/2026/06/05/hr1-work-requirement-affect-californians-medi-cal-policy-at-a-glance/">
                California Health Care Foundation: H.R. 1 work requirements at a glance
              </a>
            </li>
          </ul>
          <p>Next update: March 2027.</p>

          <p>
            <button className="mbtn" id="cp">
              Copy the data
            </button>{' '}
            <span id="msg" aria-live="polite" className="msg" />
          </p>
        </div>
      </div>
    </div>
  )
}
