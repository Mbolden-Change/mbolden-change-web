'use client'

import {useEffect, useRef, type IframeHTMLAttributes} from 'react'
import {createVideoTracker, type VideoTracking} from '@/lib/videoTracking'

type YouTubeVideoProps = Omit<IframeHTMLAttributes<HTMLIFrameElement>, 'src'> & {
  /** The embed address, on youtube-nocookie.com or youtube.com. */
  src: string
  videoId: string
  title: string
  tracking: VideoTracking
}

const YOUTUBE_ORIGIN = /^https:\/\/www\.youtube(?:-nocookie)?\.com$/
/** How often the player is asked to start reporting, until it answers. */
const HELLO_EVERY_MS = 250
const HELLO_GIVE_UP_MS = 15000
const PLAYING = 1
const ENDED = 0

/** The embed address with the player's reporting switched on. */
export function withPlayerReports(src: string) {
  try {
    const url = new URL(src)
    url.searchParams.set('enablejsapi', '1')
    return url.toString()
  } catch {
    return src
  }
}

/**
 * Every YouTube player on the site: the same iframe as before, plus Google
 * Analytics tracking. The player reports play, position and the end by
 * message to this page (the protocol YouTube's IFrame Player API uses), so no
 * script is loaded from YouTube and nothing more loads than the iframe itself.
 */
export default function YouTubeVideo({src, videoId, title, tracking, ...iframeProps}: YouTubeVideoProps) {
  const ref = useRef<HTMLIFrameElement>(null)
  const {placement, label} = tracking

  useEffect(() => {
    const iframe = ref.current
    if (!iframe) return
    const tracker = createVideoTracker({videoId, placement, label})
    const channel = `mbolden-${videoId}`
    let answered = false
    let duration = 0
    let state: number | null = null
    let asked = 0

    // The player starts reporting once it hears this. It may not be ready when
    // the iframe loads, so it's repeated until the first answer.
    const hello = () => {
      if (answered || asked * HELLO_EVERY_MS > HELLO_GIVE_UP_MS) {
        window.clearInterval(timer)
        return
      }
      asked += 1
      try {
        const origin = new URL(iframe.src).origin
        iframe.contentWindow?.postMessage(JSON.stringify({event: 'listening', id: channel, channel: 'widget'}), origin)
      } catch {
        // The iframe isn't there (yet).
      }
    }
    const timer = window.setInterval(hello, HELLO_EVERY_MS)

    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframe.contentWindow || !YOUTUBE_ORIGIN.test(event.origin)) return
      let info: {currentTime?: unknown; duration?: unknown; playerState?: unknown} | undefined
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data
        info = data?.info
      } catch {
        return
      }
      answered = true
      if (!info || typeof info !== 'object') return
      if (typeof info.duration === 'number' && info.duration > 0) duration = info.duration
      if (typeof info.playerState === 'number' && info.playerState !== state) {
        state = info.playerState
        if (state === PLAYING) tracker.play(duration)
        else if (state === ENDED) tracker.ended(duration)
      }
      if (typeof info.currentTime === 'number' && state === PLAYING) tracker.time(info.currentTime, duration)
    }
    window.addEventListener('message', onMessage)

    return () => {
      window.clearInterval(timer)
      window.removeEventListener('message', onMessage)
    }
  }, [videoId, placement, label])

  return <iframe ref={ref} src={withPlayerReports(src)} title={title} {...iframeProps} />
}
