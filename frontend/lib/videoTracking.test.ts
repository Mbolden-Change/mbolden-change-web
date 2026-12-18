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
        autoplay: false,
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
      autoplay: false,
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

describe('a video that starts by itself (muted autoplay)', () => {
  const AUTO = {videoId: 'holiday', placement: 'donateHero:donate02', label: 'Holiday video', autoplay: true}
  const setActivation = (isActive: boolean | undefined) =>
    Object.defineProperty(window.navigator, 'userActivation', {
      value: isActive === undefined ? undefined : {isActive},
      configurable: true,
    })
  afterEach(() => setActivation(undefined))

  it('sends nothing when it plays to the end untouched', () => {
    const tracker = createVideoTracker(AUTO)
    tracker.play(LENGTH)
    playThrough(tracker, 0, 100)
    tracker.pause()
    tracker.ended(LENGTH)
    expect(sent()).toEqual([])
  })

  it('sends video_start when the sound is turned on, then counts play from there', () => {
    const tracker = createVideoTracker(AUTO)
    tracker.play(LENGTH)
    playThrough(tracker, 0, 10)
    tracker.unmuted(LENGTH)
    expect(sent()).toEqual([
      {
        name: 'video_start',
        video_id: 'holiday',
        video_label: 'Holiday video',
        placement: 'donateHero:donate02',
        video_duration: 100,
        autoplay: true,
      },
    ])
    playThrough(tracker, 10.25, 59.75)
    // 75% reached, but under half played since the sound came on.
    playThrough(tracker, 60, 80)
    expect(names()).toEqual(['video_start', 'video_watched'])
    expect(sent()[1].autoplay).toBe(true)
  })

  it('does not count the play before the sound came on', () => {
    const tracker = createVideoTracker(AUTO)
    tracker.play(LENGTH)
    playThrough(tracker, 0, 60)
    tracker.unmuted(LENGTH)
    playThrough(tracker, 60.25, 100)
    tracker.pause()
    tracker.ended(LENGTH)
    expect(names()).toEqual(['video_start'])
  })

  it('counts from a press of play after a pause', () => {
    const tracker = createVideoTracker(AUTO)
    tracker.play(LENGTH)
    playThrough(tracker, 0, 5)
    tracker.pause()
    expect(sent()).toEqual([])
    tracker.play(LENGTH)
    expect(names()).toEqual(['video_start'])
    playThrough(tracker, 5, 75)
    expect(names()).toEqual(['video_start', 'video_watched'])
  })

  it('counts from a restart after the end', () => {
    const tracker = createVideoTracker(AUTO)
    tracker.play(LENGTH)
    playThrough(tracker, 0, 100)
    tracker.pause()
    tracker.ended(LENGTH)
    tracker.play(LENGTH)
    playThrough(tracker, 0, 75)
    expect(names()).toEqual(['video_start', 'video_watched'])
  })

  it('sends each event once, however often the visitor interacts', () => {
    const tracker = createVideoTracker(AUTO)
    tracker.play(LENGTH)
    tracker.unmuted(LENGTH)
    tracker.unmuted(LENGTH)
    playThrough(tracker, 0, 100)
    tracker.pause()
    tracker.ended(LENGTH)
    tracker.play(LENGTH)
    playThrough(tracker, 0, 100)
    expect(names()).toEqual(['video_start', 'video_watched'])
  })

  it('ignores a pause and resume the browser does by itself', () => {
    setActivation(false)
    const tracker = createVideoTracker(AUTO)
    tracker.play(LENGTH)
    playThrough(tracker, 0, 20)
    tracker.pause()
    tracker.play(LENGTH)
    tracker.unmuted(LENGTH)
    playThrough(tracker, 20, 100)
    tracker.ended(LENGTH)
    expect(sent()).toEqual([])
    // The visitor's own click still counts.
    setActivation(true)
    tracker.play(LENGTH)
    expect(names()).toEqual(['video_start'])
  })

  it('leaves a video started by a click unchanged', () => {
    const tracker = createVideoTracker(META)
    tracker.play(LENGTH)
    tracker.unmuted(LENGTH)
    tracker.pause()
    tracker.play(LENGTH)
    playThrough(tracker, 0, 75)
    expect(sent().map((event) => [event.name, event.autoplay])).toEqual([
      ['video_start', false],
      ['video_watched', false],
    ])
  })
})

describe('videoLabel', () => {
  it('takes the first name that is not empty', () => {
    expect(videoLabel(undefined, '  ', 'Headline', 'Alt')).toBe('Headline')
    expect(videoLabel(' Gateway Fund video ', 'Headline')).toBe('Gateway Fund video')
    expect(videoLabel(null, undefined, '')).toBeUndefined()
  })
})
