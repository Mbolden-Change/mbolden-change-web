'use client'

import MuxPlayer from '@mux/mux-player-react/lazy'
import type {VideoTracking} from '@/lib/videoTracking'
import {useVideoTracking} from '../../video/useVideoTracking'

type MuxVideoProps = {
  playbackId: string
  title: string
  poster?: string
  /** Where this video sits and its name, for Google Analytics. */
  tracking: VideoTracking
}

/**
 * Mux Player for a click-to-play video. It mounts only after someone presses
 * our play button, so the player script and the stream load then, not with
 * the page, and the video starts without a second click. Every click-to-play
 * Mux video renders this, so each one is tracked (video_start, video_watched).
 */
export default function MuxVideo({playbackId, title, poster, tracking}: MuxVideoProps) {
  const tracked = useVideoTracking(playbackId, tracking)
  return (
    <MuxPlayer
      loading="page"
      playbackId={playbackId}
      streamType="on-demand"
      autoPlay
      poster={poster}
      placeholder={poster}
      metadataVideoTitle={title}
      // Same privacy stance as youtube-nocookie: no Mux Data viewer cookie.
      disableCookies
      {...tracked}
      accentColor="var(--brand-warm-yellow)"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        // The player's controls sit on a dark bar: the site's yellow focus ring, in place of the player's blue one.
        '--media-focus-box-shadow': 'inset 0 0 0 3px var(--brand-warm-yellow)',
      }}
    />
  )
}
