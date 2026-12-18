import {createVideoTracker, resetVideoTrackingForTests, videoLabel} from './videoTracking'
import {gaEvent} from './ga'

jest.mock('./ga', () => ({gaEvent: jest.fn()}))

const sent = () => (gaEvent as jest.Mock).mock.calls.map(([name, params]) => ({name, ...params}))
const names = () => sent().map((event) => event.name)

const META = {videoId: 'abc123', placement: 'videoFeature:year-in-review', label: 'Year in Review'}
const LENGTH = 100

/** Plays from `from` to `to`, reporting every quarter second as a player does. */
function playThrough(tracker: ReturnType<typeof createVideoTracker>, from: number, to: number) {
  for (let t = from; t <= to + 1e-9; t += 0.25) tracker.time(t, LENGTH)
}

beforeEach(() => {
  ;(gaEvent as jest.Mock).mockClear()
  resetVideoTrackingForTests()
  window.history.replaceState(null, '', '/')
})

describe('video_start', () => {
  it('is sent once, on the first play, with the four parameters', () => {
    const tracker = createVideoTracker(META)
    tracker.play(LENGTH)
    tracker.play(LENGTH)
    expect(sent()).toEqual([
      {
        name: 'video_start',
        video_id: 'abc123',
        video_label: 'Year in Review',
        placement: 'videoFeature:year-in-review',
        video_duration: 100,
      },
    ])
  })

  it('waits for the length when play comes before it is known', () => {
    const tracker = createVideoTracker(META)
    tracker.play(NaN)
    expect(sent()).toEqual([])
    tracker.time(0.2, 93.6)
    expect(sent()).toEqual([expect.objectContaining({name: 'video_start', video_duration: 94})])
  })

  it('uses the video ID when there is no name', () => {
    createVideoTracker({videoId: 'abc123', placement: 'impactHero:k1'}).play(LENGTH)
    expect(sent()[0].video_label).toBe('abc123')
  })
})

describe('video_watched', () => {
  it('is sent once at 75% of real play', () => {
    const tracker = createVideoTracker(META)
    tracker.play(LENGTH)
    playThrough(tracker, 0, 74.5)
    expect(names()).toEqual(['video_start'])
    playThrough(tracker, 74.75, 100)
    tracker.ended(LENGTH)
    expect(names()).toEqual(['video_start', 'video_watched'])
    expect(sent()[1]).toEqual({
      name: 'video_watched',
      video_id: 'abc123',
      video_label: 'Year in Review',
      placement: 'videoFeature:year-in-review',
      video_duration: 100,
    })
  })

  it('is not sent for a seek straight to the end', () => {
    const tracker = createVideoTracker(META)
    tracker.play(LENGTH)
    playThrough(tracker, 0, 5)
    tracker.time(99, LENGTH)
    playThrough(tracker, 99, 100)
    tracker.ended(LENGTH)
    expect(names()).toEqual(['video_start'])
  })

  it('is not sent for a seek past 75% with less than half played', () => {
    const tracker = createVideoTracker(META)
    tracker.play(LENGTH)
    playThrough(tracker, 0, 30)
    tracker.time(80, LENGTH)
    playThrough(tracker, 80, 95)
    expect(names()).toEqual(['video_start'])
  })

  it('is sent when the video ends with at least half of it played', () => {
    const tracker = createVideoTracker(META)
    tracker.play(LENGTH)
    playThrough(tracker, 0, 55)
    tracker.time(99.5, LENGTH)
    tracker.ended(LENGTH)
    expect(names()).toEqual(['video_start', 'video_watched'])
  })

  it('counts a replay after a seek to the end, and still sends once', () => {
    const tracker = createVideoTracker(META)
    tracker.play(LENGTH)
    tracker.time(99, LENGTH)
    tracker.ended(LENGTH)
    tracker.play(LENGTH)
    playThrough(tracker, 0, 100)
    tracker.ended(LENGTH)
    tracker.play(LENGTH)
    playThrough(tracker, 0, 100)
    tracker.ended(LENGTH)
    expect(names()).toEqual(['video_start', 'video_watched'])
  })

  it('does not count time skipped while paused', () => {
    const tracker = createVideoTracker(META)
    tracker.play(LENGTH)
    playThrough(tracker, 0, 10)
    // Paused, dragged to 76, then play again.
    tracker.play(LENGTH)
    playThrough(tracker, 76, 100)
    tracker.ended(LENGTH)
    expect(names()).toEqual(['video_start'])
  })

  it('is kept per video for the page view, across a player that is closed and reopened', () => {
    const first = createVideoTracker(META)
    first.play(LENGTH)
    playThrough(first, 0, 80)
    const reopened = createVideoTracker(META)
    reopened.play(LENGTH)
    playThrough(reopened, 0, 100)
    reopened.ended(LENGTH)
    expect(names()).toEqual(['video_start', 'video_watched'])
  })

  it('tracks two videos on a page separately', () => {
    const one = createVideoTracker(META)
    const two = createVideoTracker({videoId: 'zzz', placement: 'impactHero:k1', label: 'Gateway'})
    one.play(LENGTH)
    two.play(LENGTH)
    playThrough(two, 0, 80)
    expect(sent().map((event) => `${event.name}:${event.video_id}`)).toEqual([
      'video_start:abc123',
      'video_start:zzz',
      'video_watched:zzz',
    ])
  })

  it('starts again on another page', () => {
    const tracker = createVideoTracker(META)
    tracker.play(LENGTH)
    window.history.pushState(null, '', '/donate')
    tracker.play(LENGTH)
    expect(names()).toEqual(['video_start', 'video_start'])
  })
})

describe('videoLabel', () => {
  it('takes the first name that is not empty', () => {
    expect(videoLabel(undefined, '  ', 'Headline', 'Alt')).toBe('Headline')
    expect(videoLabel(' Gateway Fund video ', 'Headline')).toBe('Gateway Fund video')
    expect(videoLabel(null, undefined, '')).toBeUndefined()
  })
})
