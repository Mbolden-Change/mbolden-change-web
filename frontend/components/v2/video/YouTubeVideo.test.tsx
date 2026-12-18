import {act, render} from '@testing-library/react'
import YouTubeVideo, {withPlayerReports} from './YouTubeVideo'
import {gaEvent} from '@/lib/ga'
import {resetVideoTrackingForTests} from '@/lib/videoTracking'

jest.mock('@/lib/ga', () => ({gaEvent: jest.fn()}))

const SRC = 'https://www.youtube-nocookie.com/embed/iH_Uaczea6U?autoplay=1&rel=0&playsinline=1'
const names = () => (gaEvent as jest.Mock).mock.calls.map(([name]) => name)

function setup() {
  const {container} = render(
    <YouTubeVideo
      src={SRC}
      videoId="iH_Uaczea6U"
      title="The Gateway Fund video"
      tracking={{placement: 'textMediaPopup:gateway-fund', label: 'The Gateway Fund video'}}
    />,
  )
  const iframe = container.querySelector('iframe')!
  const report = (info: object, origin = 'https://www.youtube-nocookie.com', source: unknown = iframe.contentWindow) =>
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: JSON.stringify({event: 'infoDelivery', info}),
          origin,
          source: source as MessageEventSource,
        }),
      )
    })
  return {iframe, report}
}

beforeEach(() => {
  ;(gaEvent as jest.Mock).mockClear()
  resetVideoTrackingForTests()
})

it('keeps the embed address and switches on the player reports', () => {
  const {iframe} = setup()
  expect(iframe.getAttribute('src')).toBe(`${SRC}&enablejsapi=1`)
  expect(iframe.getAttribute('title')).toBe('The Gateway Fund video')
  expect(withPlayerReports('https://www.youtube.com/embed/abc')).toBe('https://www.youtube.com/embed/abc?enablejsapi=1')
})

it('sends video_start on play and video_watched at 75% of real play', () => {
  const {report} = setup()
  report({duration: 100, playerState: -1})
  expect(names()).toEqual([])
  report({playerState: 1, currentTime: 0})
  expect(gaEvent).toHaveBeenCalledWith('video_start', {
    video_id: 'iH_Uaczea6U',
    video_label: 'The Gateway Fund video',
    placement: 'textMediaPopup:gateway-fund',
    video_duration: 100,
    autoplay: false,
  })
  for (let t = 0.5; t <= 76; t += 0.5) report({currentTime: t})
  expect(names()).toEqual(['video_start', 'video_watched'])
})

it('does not count a seek to the end', () => {
  const {report} = setup()
  report({duration: 100, playerState: 1, currentTime: 0})
  report({currentTime: 99})
  report({playerState: 0})
  expect(names()).toEqual(['video_start'])
})

it('ignores messages from anywhere else', () => {
  const {report} = setup()
  report({duration: 100, playerState: 1, currentTime: 0}, 'https://example.com')
  report({duration: 100, playerState: 1, currentTime: 0}, 'https://www.youtube-nocookie.com', window)
  expect(names()).toEqual([])
})
