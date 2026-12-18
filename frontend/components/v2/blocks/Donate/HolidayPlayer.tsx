'use client'

import MuxPlayer, {type MuxPlayerProps} from '@mux/mux-player-react'
import {useEffect, useRef, type ElementRef} from 'react'
import type {VideoTracking} from '@/lib/videoTracking'
import {useVideoTracking} from '../../video/useVideoTracking'

type HolidayPlayerProps = {
  playbackId: string
  poster: string
  muted: boolean
  /** Where this video sits and its name, for Google Analytics. */
  tracking: VideoTracking
  onPlaying: () => void
  onWaiting: () => void
  onEnded: () => void
  onError: () => void
}

// No Mux controls, error box or spinner: the hero draws its own two buttons.
const PLAYER_STYLE: MuxPlayerProps['style'] = {
  '--controls': 'none',
  '--dialog': 'none',
  '--loading-indicator': 'none',
  '--media-object-fit': 'cover',
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
}

/**
 * The Donate hero's holiday video. DonateHero imports this file only when the
 * video is going to play, so the Mux player script loads for those visits alone.
 */
export default function HolidayPlayer({
  playbackId,
  poster,
  muted,
  tracking,
  onPlaying,
  onWaiting,
  onEnded,
  onError,
}: HolidayPlayerProps) {
  const ref = useRef<ElementRef<typeof MuxPlayer>>(null)
  const tracked = useVideoTracking(playbackId, tracking)

  useEffect(() => {
    if (ref.current) ref.current.muted = muted
  }, [muted])

  return (
    <MuxPlayer
      ref={ref}
      playbackId={playbackId}
      streamType="on-demand"
      autoPlay="muted"
      muted={muted}
      playsInline
      loop={false}
      nohotkeys
      preload="auto"
      poster={poster}
      // Same privacy stance as the site's other Mux videos: no Mux Data viewer cookie.
      disableCookies
      accentColor="var(--brand-warm-yellow)"
      {...tracked}
      onPlaying={onPlaying}
      onWaiting={onWaiting}
      onEnded={(event) => {
        tracked.onEnded(event)
        onEnded()
      }}
      onError={onError}
      style={PLAYER_STYLE}
    />
  )
}
