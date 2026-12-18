/**
 * Google Analytics events for every video on the site: `video_start` on the
 * first play and `video_watched` once someone has really watched it. A video
 * that starts by itself (muted autoplay) sends nothing until the visitor
 * interacts with its player: unmutes it, presses play after a pause, or
 * restarts it. Play is counted only from that moment. Both events go
 * through gaEvent, so consent, Global Privacy Control and internal traffic are
 * handled there. Players report to this through components/v2/video
 * (useVideoTracking for Mux, YouTubeVideo for YouTube); no block sends these
 * events itself.
 */
import {gaEvent} from './ga'

export type VideoTracking = {
  /** Block type plus its Section ID or `_key`, such as `videoFeature:year-in-review`. */
  placement: string
  /** A readable name for reports. Falls back to the video's ID. */
  label?: string | null
  /**
   * True for a video that starts by itself. Nothing is sent, and no play is
   * counted, until the visitor interacts with the player.
   */
  autoplay?: boolean
}

type VideoMeta = VideoTracking & {
  /** Mux playback ID or YouTube video ID. */
  videoId: string
}

/** The share of the video's length someone has to reach. */
const WATCHED_POSITION = 0.75
/** The share of the video's length that has to have actually played, so a seek to the end doesn't count. */
const WATCHED_PLAYED = 0.5
/**
 * Two time reports further apart than this (in seconds of video) are a seek,
 * not play. Players report every quarter second or so; double speed and a
 * busy page still stay well under it.
 */
const MAX_STEP = 2
/** Google Analytics keeps 100 characters of a parameter. */
const MAX_LABEL = 100

type VideoState = {
  /** Play began and `video_start` hasn't gone yet (it waits for the length). */
  startDue: boolean
  started: boolean
  watched: boolean
  /** False for an autoplay video until the visitor interacts with its player. */
  engaged: boolean
  /** Paused or ended, so the next play is a press of play or a restart. */
  halted: boolean
  /** Seconds of video actually played, added up between time reports. */
  played: number
  lastTime: number | null
  duration: number
}

// One entry per video per page view. Moving to another page starts again.
let states = new Map<string, VideoState>()
let statesPath: string | null = null

function stateFor(meta: VideoMeta): VideoState {
  const path = window.location.pathname
  if (path !== statesPath) {
    states = new Map()
    statesPath = path
  }
  const key = `${meta.placement}|${meta.videoId}`
  let state = states.get(key)
  if (!state) {
    state = {
      startDue: false,
      started: false,
      watched: false,
      engaged: meta.autoplay !== true,
      halted: false,
      played: 0,
      lastTime: null,
      duration: 0,
    }
    states.set(key, state)
  }
  return state
}

const validDuration = (duration: number | undefined | null): duration is number =>
  typeof duration === 'number' && Number.isFinite(duration) && duration > 0

function send(name: 'video_start' | 'video_watched', meta: VideoMeta, state: VideoState) {
  gaEvent(name, {
    video_id: meta.videoId,
    video_label: (meta.label?.trim() || meta.videoId).slice(0, MAX_LABEL),
    placement: meta.placement,
    video_duration: Math.round(state.duration),
    autoplay: meta.autoplay === true,
  })
}

/**
 * True when the visitor has just clicked, tapped or pressed a key, so a play or
 * unmute is theirs and not the browser's (which pauses and resumes muted
 * videos by itself). Browsers that can't tell count it as the visitor's.
 */
function visitorActed() {
  const activation = (navigator as Navigator & {userActivation?: {isActive: boolean}}).userActivation
  return activation ? activation.isActive : true
}

/** The visitor took over an autoplay video: play counts from here. */
function engage(state: VideoState) {
  state.engaged = true
  state.played = 0
  state.lastTime = null
}

function sendStartIfDue(meta: VideoMeta, state: VideoState) {
  if (!state.startDue || state.started || !validDuration(state.duration)) return
  state.started = true
  state.startDue = false
  send('video_start', meta, state)
}

function sendWatched(meta: VideoMeta, state: VideoState) {
  // A video that is watched has started, whatever the player reported first.
  state.startDue = !state.started
  sendStartIfDue(meta, state)
  state.watched = true
  send('video_watched', meta, state)
}

/** The first name that isn't empty: the analytics name, then the title, then the cover's alt text. */
export function videoLabel(...candidates: Array<string | null | undefined>): string | undefined {
  for (const candidate of candidates) {
    const text = candidate?.trim()
    if (text) return text
  }
  return undefined
}

/**
 * What a player reports: play began, where playback is, and the end. State is
 * kept per video per page view, so a player that is closed and opened again
 * (a pop-up) carries on where it was and nothing is sent twice.
 */
export function createVideoTracker(meta: VideoMeta) {
  return {
    /** Playback began. `video_start` goes once, as soon as the length is known. */
    play(duration?: number) {
      const state = stateFor(meta)
      if (validDuration(duration)) state.duration = duration
      const resumed = state.halted
      state.halted = false
      if (!state.engaged) {
        // An autoplay's own start isn't the visitor's. Play after a pause or the end is.
        if (!resumed || !visitorActed()) return
        engage(state)
      }
      if (!state.started) state.startDue = true
      // What comes next continues from wherever play began, so it isn't read as a seek.
      state.lastTime = null
      sendStartIfDue(meta, state)
    },
    /** The player's position, in seconds. Call it as often as the player reports it. */
    time(currentTime: number, duration?: number) {
      const state = stateFor(meta)
      if (state.watched && state.started) return
      if (validDuration(duration)) state.duration = duration
      if (!state.engaged) return
      sendStartIfDue(meta, state)
      if (state.watched || !Number.isFinite(currentTime)) return
      if (state.lastTime !== null) {
        const step = currentTime - state.lastTime
        if (step > 0 && step <= MAX_STEP) state.played += step
      }
      state.lastTime = currentTime
      if (!validDuration(state.duration)) return
      if (
        state.played >= state.duration * WATCHED_PLAYED &&
        currentTime >= state.duration * WATCHED_POSITION
      ) {
        sendWatched(meta, state)
      }
    },
    /** The video reached its end. */
    ended(duration?: number) {
      const state = stateFor(meta)
      if (validDuration(duration)) state.duration = duration
      state.lastTime = null
      state.halted = true
      if (!state.engaged || state.watched || !validDuration(state.duration)) return
      if (state.played >= state.duration * WATCHED_PLAYED) sendWatched(meta, state)
    },
    /** The video was paused. */
    pause() {
      stateFor(meta).halted = true
    },
    /** The sound was turned on. On an autoplay video this is the visitor taking over. */
    unmuted(duration?: number) {
      const state = stateFor(meta)
      if (validDuration(duration)) state.duration = duration
      if (state.engaged || !visitorActed()) return
      engage(state)
      if (state.halted) return
      // Already playing: this is the start.
      state.startDue = true
      sendStartIfDue(meta, state)
    },
  }
}

export type VideoTracker = ReturnType<typeof createVideoTracker>

/** For tests. */
export function resetVideoTrackingForTests() {
  states = new Map()
  statesPath = null
}
