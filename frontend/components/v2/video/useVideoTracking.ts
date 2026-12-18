'use client'

import {useMemo} from 'react'
import {createVideoTracker, type VideoTracking} from '@/lib/videoTracking'

/** The part of a media element (a <video> or Mux Player) the tracking reads. */
type MediaLike = {currentTime?: number; duration?: number; muted?: boolean; volume?: number}

const media = (event: {target: unknown}) => (event.target ?? {}) as MediaLike

/**
 * Google Analytics tracking for a Mux Player or a <video>: spread the result
 * onto the player. Every Mux video on the site goes through this, so a new
 * video block is tracked by rendering MuxVideo (or by spreading this). A video
 * that starts by itself passes `autoplay: true` in its tracking.
 */
export function useVideoTracking(videoId: string, {placement, label, autoplay}: VideoTracking) {
  return useMemo(() => {
    const tracker = createVideoTracker({videoId, placement, label, autoplay})
    return {
      onPlay: (event: {target: unknown}) => tracker.play(media(event).duration),
      onTimeUpdate: (event: {target: unknown}) => {
        const {currentTime, duration} = media(event)
        if (typeof currentTime === 'number') tracker.time(currentTime, duration)
      },
      onEnded: (event: {target: unknown}) => tracker.ended(media(event).duration),
      onPause: () => tracker.pause(),
      // On a video that started by itself, turning the sound on is the visitor taking over.
      onVolumeChange: (event: {target: unknown}) => {
        const {muted, volume, duration} = media(event)
        if (muted === false && volume !== 0) tracker.unmuted(duration)
      },
    }
  }, [videoId, placement, label, autoplay])
}
