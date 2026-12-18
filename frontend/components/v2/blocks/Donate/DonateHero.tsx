'use client'

import classNames from 'classnames'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type MouseEvent,
} from 'react'
import type {DonateHero as DonateHeroType} from '@/sanity/types'
import CharityBadge, {type CharityBadgeData} from '@/components/CharityBadge/CharityBadge'
import CandidSeal, {type CandidSealData} from '@/components/CandidSeal/CandidSeal'
import {gaEvent} from '@/lib/ga'
import {videoLabel, type VideoTracking} from '@/lib/videoTracking'
import {MAIN_FORM_FUND, ZEFFY_FUND_ATTR, listenForZeffy} from '@/lib/zeffyEvents'
import {useScrollReveal} from '../../motion/useScrollReveal'
import {getMuxPlaybackId} from '../TextMedia/videoSource'
import ZeffyEmbed from './ZeffyEmbed'
import {OTHER_WAYS_ID} from './GivingOptions'
import {zeffyPageUrl} from './zeffy'
import styles from './Donate.module.scss'

/** The page query adds `charityBadge` and `candidSeal` from Site Settings. */
export type DonateHeroProps = DonateHeroType & {
  _key?: string
  charityBadge?: CharityBadgeData | null
  candidSeal?: CandidSealData | null
}

/**
 * Scrolls to the Other Ways to Give section (a jump with reduced motion) and
 * moves focus to its heading. Without the section on the page, the link acts
 * as a plain link.
 */
const scrollToOtherWays = (event: MouseEvent<HTMLAnchorElement>) => {
  const section = document.getElementById(OTHER_WAYS_ID)
  if (!section) return
  event.preventDefault()
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  section.scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block: 'start'})
  section.querySelector<HTMLElement>('h2')?.focus({preventScroll: true})
  // Keeps the address shareable, as a plain link would.
  if (window.location.hash !== `#${OTHER_WAYS_ID}`) window.history.pushState(window.history.state, '', `#${OTHER_WAYS_ID}`)
}

/** Set once the holiday video has ended, been skipped or failed, so it plays once per visit. */
export const HOLIDAY_SEEN_KEY = 'mb-holiday-video-seen'
/** The video has this long to start once the hero is on screen. */
const HOLIDAY_START_MS = 2500
/** Once playing, a stall longer than this ends the video. */
const HOLIDAY_STALL_MS = 4000
/** Matches the fade in Donate.module.scss. */
const HOLIDAY_FADE_MS = 600

/**
 * Runs as the page is read, before React starts, so a returning visitor (or
 * one with reduced motion) never sees the video's first frame flash by. It
 * marks the hero when the video will play; unmarked, the hero looks as it does
 * without the video. Same test as shouldPlayHoliday below.
 */
const HOLIDAY_GATE_SCRIPT = `<script>(function(){try{if(matchMedia('(prefers-reduced-motion: reduce)').matches||sessionStorage.getItem('${HOLIDAY_SEEN_KEY}'))return;document.currentScript.parentElement.parentElement.setAttribute('data-holiday','on')}catch(e){}})()</script>`

/** Mux's still of the video's first frame, shown until the video plays. */
const holidayPoster = (playbackId: string) =>
  `https://image.mux.com/${playbackId}/thumbnail.webp?time=0&width=640`

/** Not with reduced motion, not twice in a visit, and not where the visit can't be remembered. */
function shouldPlayHoliday() {
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
    return !window.sessionStorage.getItem(HOLIDAY_SEEN_KEY)
  } catch {
    return false
  }
}

function markHolidaySeen() {
  try {
    window.sessionStorage.setItem(HOLIDAY_SEEN_KEY, '1')
  } catch {
    // Not saved; the video is still done for this page.
  }
}

type HolidayPlayerType = ComponentType<{
  playbackId: string
  poster: string
  muted: boolean
  tracking: VideoTracking
  onPlaying: () => void
  onWaiting: () => void
  onEnded: () => void
  onError: () => void
}>

/**
 * 'off': no video, the hero as it always was. 'playing': the video covers the
 * copy. 'leaving': the video fades out as the copy rises in. 'done': the
 * player is gone.
 */
type HolidayStage = 'off' | 'playing' | 'leaving' | 'done'
type HolidayAction = 'complete' | 'skip' | 'sound_on' | 'failed'

/** Heading and intro on cream, beside the main Zeffy form. */
export default function DonateHero({
  _key,
  eyebrow,
  heading,
  intro,
  form,
  showCharityBadge,
  showCandidSeal,
  badgeText,
  otherWaysLinkText,
  showHolidayVideo,
  holidayVideoPlaybackId,
  analyticsLabel,
  charityBadge,
  candidSeal,
}: DonateHeroProps) {
  const {ref, phase} = useScrollReveal<HTMLElement>(0.1)
  const formRef = useRef<HTMLDivElement>(null)
  const pageUrl = zeffyPageUrl(form)

  // The holiday video (seasonal): plays over the copy once per visit, then
  // fades into it. The server always sends the 'playing' markup when the
  // switch is on; the gate script and the effect below settle who sees it.
  const holidayId = showHolidayVideo === true ? getMuxPlaybackId(holidayVideoPlaybackId) : null
  const [holiday, setHoliday] = useState<HolidayStage>(holidayId ? 'playing' : 'off')
  // True once this browser is known to play the video.
  const [holidayLive, setHolidayLive] = useState(false)
  // True when the copy appears at once, without the fade (the video failed).
  const [holidayInstant, setHolidayInstant] = useState(false)
  const [HolidayPlayer, setHolidayPlayer] = useState<HolidayPlayerType | null>(null)
  const [holidayStarted, setHolidayStarted] = useState(false)
  const [holidayMuted, setHolidayMuted] = useState(true)
  const holidayStageRef = useRef<HTMLDivElement>(null)
  const holidayTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const holidayOver = useRef(false)
  const holidaySent = useRef(new Set<HolidayAction>())
  // Google Analytics: where the video sits and its name in reports.
  const holidayLabel = videoLabel(analyticsLabel, heading)
  const holidayTracking = useMemo(
    // It starts by itself, muted: it counts only once the visitor turns the sound on.
    () => ({placement: `donateHero:${_key ?? 'hero'}`, label: holidayLabel, autoplay: true}),
    [_key, holidayLabel],
  )

  /** Google Analytics: each action once per page view. */
  const sendHoliday = useCallback((action: HolidayAction) => {
    if (holidaySent.current.has(action)) return
    holidaySent.current.add(action)
    gaEvent('holiday_video', {action})
  }, [])

  const clearHolidayTimer = useCallback(() => {
    if (holidayTimer.current) clearTimeout(holidayTimer.current)
    holidayTimer.current = null
  }, [])

  /** Ends the video: with the fade when it ended or was skipped, at once when it failed. */
  const endHoliday = useCallback(
    (action: 'complete' | 'skip' | 'failed') => {
      if (holidayOver.current) return
      holidayOver.current = true
      clearHolidayTimer()
      markHolidaySeen()
      sendHoliday(action)
      if (action === 'failed') {
        setHolidayInstant(true)
        setHoliday('done')
        return
      }
      setHoliday('leaving')
      holidayTimer.current = setTimeout(() => setHoliday('done'), HOLIDAY_FADE_MS)
    },
    [clearHolidayTimer, sendHoliday],
  )

  // Before the first paint React controls: the video plays, or the hero is the plain one.
  useLayoutEffect(() => {
    if (!holidayId) {
      setHoliday('off')
      return
    }
    if (holidayOver.current) return
    if (shouldPlayHoliday()) {
      setHoliday('playing')
      setHolidayLive(true)
    } else {
      setHoliday('off')
    }
  }, [holidayId])

  // The player script, and the 2.5 seconds the video has to start once the hero is on screen.
  useEffect(() => {
    if (!holidayLive) return
    let cancelled = false
    import('./HolidayPlayer').then(
      (module) => {
        if (!cancelled) setHolidayPlayer(() => module.default)
      },
      () => {
        if (!cancelled) endHoliday('failed')
      },
    )
    const startClock = () => {
      if (holidayOver.current || holidayTimer.current) return
      holidayTimer.current = setTimeout(() => endHoliday('failed'), HOLIDAY_START_MS)
    }
    const stage = holidayStageRef.current
    let observer: IntersectionObserver | undefined
    if (stage && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer?.disconnect()
        startClock()
      })
      observer.observe(stage)
    } else {
      startClock()
    }
    return () => {
      cancelled = true
      observer?.disconnect()
    }
  }, [holidayLive, endHoliday])

  useEffect(() => clearHolidayTimer, [clearHolidayTimer])

  const onHolidayPlaying = useCallback(() => {
    if (holidayOver.current) return
    clearHolidayTimer()
    setHolidayStarted(true)
  }, [clearHolidayTimer])

  const onHolidayWaiting = useCallback(() => {
    if (holidayOver.current || holidayTimer.current) return
    holidayTimer.current = setTimeout(() => endHoliday('failed'), HOLIDAY_STALL_MS)
  }, [endHoliday])

  const onHolidayEnded = useCallback(() => endHoliday('complete'), [endHoliday])
  const onHolidayError = useCallback(() => endHoliday('failed'), [endHoliday])
  const skipHoliday = useCallback(() => endHoliday('skip'), [endHoliday])

  const toggleHolidaySound = () => {
    if (holidayMuted) sendHoliday('sound_on')
    setHolidayMuted(!holidayMuted)
  }

  // Google Analytics: the main form is at least half in view, or fills at
  // least half the screen where it's taller than the screen. Once per page view.
  useEffect(() => {
    const card = formRef.current
    if (!card || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      ([entry]) => {
        const screen = entry.rootBounds?.height ?? window.innerHeight
        if (entry.intersectionRatio < 0.5 && entry.intersectionRect.height < screen / 2) return
        gaEvent('donate_form_open', {fund: MAIN_FORM_FUND})
        observer.disconnect()
      },
      {threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]},
    )
    observer.observe(card)
    return () => observer.disconnect()
  }, [pageUrl])

  // Google Analytics: the payment step and a completed donation, from Zeffy's messages.
  useEffect(() => listenForZeffy(), [])

  if (!heading) return null
  const hasBadge = showCharityBadge && Boolean(charityBadge?.image?.asset?._ref)
  // On unless switched off, so the seal shows before the block is next saved.
  const hasSeal = showCandidSeal !== false
  const linkText = otherWaysLinkText?.trim()

  const copy = (
    <>
      {eyebrow && (
        <p className={classNames(styles.eyebrow, styles.rv)} style={{'--bar': 'var(--brand-aqua-teal)'} as CSSProperties}>
          {eyebrow}
        </p>
      )}
      <h1 className={classNames(styles.heroTitle, styles.rv, styles.d1)}>{heading}</h1>
      {intro && <p className={classNames(styles.heroIntro, styles.rv, styles.d2)}>{intro}</p>}
      {(hasBadge || hasSeal || badgeText || linkText) && (
        <div className={classNames(styles.badgeRow, styles.rv, styles.d3)}>
          {(hasBadge || hasSeal) && (
            <div className={styles.seals}>
              {hasBadge && <CharityBadge badge={charityBadge} className={styles.badge} sizes="(max-width: 767px) 56px, 64px" />}
              {hasSeal && <CandidSeal seal={candidSeal} className={styles.badge} />}
            </div>
          )}
          {badgeText && <p className={styles.badgeText}>{badgeText}</p>}
          {linkText && (
            <p className={styles.otherWays}>
              <a href={`#${OTHER_WAYS_ID}`} onClick={scrollToOtherWays}>
                {linkText}
              </a>
            </p>
          )}
        </div>
      )}
    </>
  )

  return (
    <section
      ref={ref}
      className={classNames(styles.hero, phase === 'armed' && styles.armed, phase === 'in' && styles.in)}
      aria-label={heading}
    >
      <div className={classNames(styles.wrap, styles.heroGrid)}>
        {holiday === 'off' ? (
          <div className={styles.heroCopy}>{copy}</div>
        ) : (
          <div
            ref={holidayStageRef}
            className={classNames(styles.heroCopy, styles.holidayStage, holidayLive && styles.holidayLive)}
            // The gate script marks this element before React starts.
            suppressHydrationWarning
          >
            {holiday === 'playing' && !holidayLive && (
              <div hidden suppressHydrationWarning dangerouslySetInnerHTML={{__html: HOLIDAY_GATE_SCRIPT}} />
            )}
            {holiday !== 'done' && holidayId && (
              <div className={classNames(styles.holidayVideo, holiday === 'leaving' && styles.holidayLeaving)}>
                <div className={styles.holidayFrame}>
                  {/* inert as well: the Mux player would otherwise be a stop for the Tab key. */}
                  <div className={styles.holidayMedia} aria-hidden="true" inert>
                    {HolidayPlayer && (
                      <HolidayPlayer
                        playbackId={holidayId}
                        poster={holidayPoster(holidayId)}
                        muted={holidayMuted || holiday === 'leaving'}
                        tracking={holidayTracking}
                        onPlaying={onHolidayPlaying}
                        onWaiting={onHolidayWaiting}
                        onEnded={onHolidayEnded}
                        onError={onHolidayError}
                      />
                    )}
                    {/* Covers the player until its first frame plays, and stays if the player is slow to load. */}
                    {!holidayStarted && (
                      <img
                        className={styles.holidayPoster}
                        src={holidayPoster(holidayId)}
                        alt=""
                        // Not fetched where the video doesn't play (the box is hidden there).
                        loading="lazy"
                        onError={onHolidayError}
                      />
                    )}
                  </div>
                  {holiday === 'playing' && (
                    <>
                      <button
                        type="button"
                        className={classNames(styles.holidayButton, styles.holidaySound)}
                        onClick={toggleHolidaySound}
                        aria-label={holidayMuted ? 'Turn sound on' : 'Turn sound off'}
                      >
                        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                          <path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor" />
                          {holidayMuted ? (
                            <path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" strokeWidth="2" />
                          ) : (
                            <path
                              d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                            />
                          )}
                        </svg>
                      </button>
                      <button
                        type="button"
                        className={classNames(styles.holidayButton, styles.holidaySkip)}
                        onClick={skipHoliday}
                      >
                        Skip
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
            <div
              className={classNames(
                styles.holidayCopy,
                holiday === 'playing' && styles.holidayHeld,
                holidayInstant && styles.holidayInstant,
              )}
              // Keyboard focus moving into the copy (tabbing to a link) ends the video.
              onFocus={holiday === 'playing' ? skipHoliday : undefined}
            >
              {holiday === 'playing' && (
                <p className={styles.srOnly}>A short holiday video from mBOLDen Change plays here.</p>
              )}
              {copy}
            </div>
          </div>
        )}
        {pageUrl && (
          <div
            ref={formRef}
            className={classNames(styles.formCard, styles.rv, styles.d2)}
            {...{[ZEFFY_FUND_ATTR]: MAIN_FORM_FUND}}
          >
            <ZeffyEmbed form={form} />
            <p className={styles.formNote}>
              Secure giving through Zeffy. Form not loading?{' '}
              <a href={pageUrl} target="_blank" rel="noopener noreferrer">
                Give on Zeffy
              </a>
              .
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
