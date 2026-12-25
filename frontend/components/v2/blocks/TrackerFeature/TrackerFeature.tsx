'use client'

import {useEffect, useRef, useState} from 'react'
import Link from 'next/link'
import classNames from 'classnames'
import SkewButton from '@/components/atoms/SkewButton'
import TextLink from '@/components/atoms/TextLink'
import type {TrackerFeature as TrackerFeatureType} from '@/sanity/types'
import {trackTrackerFeatureClick} from '@/lib/analytics'
import {isRenderableInternalOrExternalLink} from '@/utils/internalOrExternalLink'
import type {GeoData, SeriesData} from '@/components/v2/tracker/engine'
import {BASE, CTY, RAMP_MAX, col, mfull, sg} from '@/components/v2/tracker/scale'
import {useScrollReveal} from '../../motion/useScrollReveal'
import styles from './TrackerFeature.module.scss'

export type TrackerFeatureProps = TrackerFeatureType

const TRACKER_PATH = '/medi-cal-tracker'
/** The series the map shows, from the tracker's own data file. */
const FIELD = 'undoc_children'
/** How long the months take to play, start to finish. */
const PLAY_MS = 6000
// Where each county's label sits, as an offset from the middle of its shape (the tracker's own offsets).
const LABEL_OFFSET: Record<string, [number, number]> = {
  'San Francisco': [-20, -62],
  'San Mateo': [-28, 10],
  'Santa Clara': [10, -10],
  Alameda: [10, 0],
}

type MapData = {
  geo: GeoData
  /** January 2025 to the latest month in the data. */
  months: string[]
  /** For each county, the change since January 2025 in each of those months, in percent. */
  change: Record<string, number[]>
}

/** The middle of a county's outline. The shapes use absolute M and L points only. */
function center(path: string): [number, number] {
  const numbers = path.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? []
  const xs = numbers.filter((_, index) => index % 2 === 0)
  const ys = numbers.filter((_, index) => index % 2 === 1)
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
}

/** The tracker's shapes and numbers, fetched only once the block is close to the screen. */
async function loadMapData(): Promise<MapData> {
  const [seriesFile, geoFile] = await Promise.all([
    import('@/content/medi-cal-tracker/series.json'),
    import('@/content/medi-cal-tracker/bay-geo.json'),
  ])
  const series = seriesFile.default as SeriesData
  const start = series.months.indexOf(BASE)
  const change: Record<string, number[]> = {}
  for (const county of CTY) {
    const counts = series.series[county][FIELD]
    const base = counts[start] as number
    // A month DHCS hasn't published keeps the month before it.
    let previous = 0
    change[county] = counts.slice(start).map((count) => (previous = count == null ? previous : (count / base - 1) * 100))
  }
  return {geo: geoFile.default, months: series.months.slice(start), change}
}

/**
 * The four counties, shaded month by month from January 2025 to the latest
 * month. Plays once when it scrolls into view; with reduced motion it shows
 * the latest month only.
 */
function TrackerMap({caption}: {caption?: string}) {
  const frame = useRef<HTMLDivElement>(null)
  const [data, setData] = useState<MapData | null>(null)
  // The month shown, as an index into data.months. null: not started.
  const [month, setMonth] = useState<number | null>(null)
  const [visible, setVisible] = useState(false)

  // Load when the block is within about a screen of the viewport.
  useEffect(() => {
    const node = frame.current
    if (!node) return
    let cancelled = false
    const load = () => loadMapData().then((loaded) => !cancelled && setData(loaded), () => undefined)
    if (typeof IntersectionObserver === 'undefined') {
      load()
      setVisible(true)
      return
    }
    const near = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          near.disconnect()
          load()
        }
      },
      {rootMargin: '800px 0px'},
    )
    const seen = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          seen.disconnect()
          setVisible(true)
        }
      },
      {threshold: 0.4},
    )
    near.observe(node)
    seen.observe(node)
    return () => {
      cancelled = true
      near.disconnect()
      seen.disconnect()
    }
  }, [])

  // Play once: both the data and the map on screen.
  const last = data ? data.months.length - 1 : 0
  useEffect(() => {
    if (!data) return
    // Reduced motion: the latest month, with nothing playing.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setMonth(last)
      return
    }
    if (!visible) return
    let current = 0
    setMonth(0)
    const timer = setInterval(() => {
      current += 1
      setMonth(current)
      if (current >= last) clearInterval(timer)
    }, PLAY_MS / last)
    return () => clearInterval(timer)
  }, [data, visible, last])

  const shown = month ?? 0
  const done = data != null && month === last

  return (
    <Link
      href={TRACKER_PATH}
      className={styles.map}
      onClick={() => trackTrackerFeatureClick('map')}
    >
      <div ref={frame} className={styles.frame} aria-hidden="true">
        {data && (
          <>
            <svg className={styles.svg} viewBox={`0 0 ${data.geo.w} ${data.geo.h}`}>
              {Object.entries(data.geo.ctx).map(([name, d]) => (
                <path key={name} className={styles.around} d={d} />
              ))}
              {CTY.map((county) => (
                <path
                  key={county}
                  className={styles.county}
                  d={data.geo.main[county]}
                  style={{fill: col(FIELD, data.change[county][shown], RAMP_MAX[FIELD])}}
                />
              ))}
            </svg>
            {CTY.map((county) => {
              const [x, y] = center(data.geo.main[county])
              const [dx, dy] = LABEL_OFFSET[county]
              return (
                <span
                  key={county}
                  className={styles.label}
                  style={{left: `${((x + dx) / data.geo.w) * 100}%`, top: `${((y + dy) / data.geo.h) * 100}%`}}
                >
                  <span className={styles.name}>{county}</span>
                  {done && <span className={styles.value}>{sg(data.change[county][last])}</span>}
                </span>
              )
            })}
            <span className={styles.month}>{mfull(data.months[shown])}</span>
          </>
        )}
      </div>
      {/* The link is named by its caption on screen, so voice control can find it, plus the rest for screen readers. */}
      {caption && <span className={styles.caption}>{caption}</span>}
      <span className={styles.srOnly}>
        {caption ? '. ' : 'Undocumented children on Medi-Cal, change since January 2025. '}
        Map of Santa Clara, San Mateo, San Francisco and Alameda counties. Open the Bay Area Medi-Cal Enrollment Tracker.
      </span>
    </Link>
  )
}

export default function TrackerFeature({enabled, eyebrow, headline, body, primaryLink, secondaryLink, mapCaption}: TrackerFeatureProps) {
  const {ref, phase} = useScrollReveal<HTMLElement>()

  if (enabled !== true || !headline) return null

  const paragraphs = (body ?? '')
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
  const hasPrimary = isRenderableInternalOrExternalLink(primaryLink)
  const hasSecondary = isRenderableInternalOrExternalLink(secondaryLink)

  return (
    <section
      ref={ref}
      className={classNames(styles.wrapper, phase === 'armed' && styles.armed, phase === 'in' && styles.in)}
      aria-label={headline}
    >
      <div className={styles.inner}>
        <div className={classNames(styles.panel, styles.rv)}>
          <TrackerMap caption={mapCaption} />
        </div>
        <div className={styles.copy}>
          {eyebrow && <p className={classNames(styles.eyebrow, styles.rv)}>{eyebrow}</p>}
          <h2 className={classNames(styles.headline, styles.rv, styles.d1)}>{headline}</h2>
          {paragraphs.length > 0 && (
            <div className={classNames(styles.body, styles.rv, styles.d2)}>
              {paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          )}
          {(hasPrimary || hasSecondary) && (
            <div className={classNames(styles.actions, styles.rv, styles.d3)}>
              {hasPrimary && primaryLink && (
                <SkewButton link={primaryLink} className={styles.primary} onClick={() => trackTrackerFeatureClick('primary')}>
                  {primaryLink.title}
                </SkewButton>
              )}
              {hasSecondary && secondaryLink && (
                <span onClickCapture={() => trackTrackerFeatureClick('secondary')}>
                  <TextLink link={secondaryLink} color="black" arrow className={styles.secondary} />
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
