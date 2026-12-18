'use client'

import {useMemo} from 'react'
import {createVideoTracker, type VideoTracking} from '@/lib/videoTracking'

/** The part of a media element (a <video> or Mux Player) the tracking reads. */
type MediaLike = {currentTime?: number; duration?: number}

const media = (event: {target: unknown}) => (event.target ?? {}) as MediaLike

/**
 * Google Analytics tracking for a Mux Player or a <video>: spread the result
 * onto the player. Every Mux video on the site goes through this, so a new
 * video block is tracked by rendering MuxVideo (or by spreading this).
 */
export function useVideoTracking(videoId: string, {placement, label}: VideoTracking) {
  return useMemo(() => {
    const tracker = createVideoTracker({videoId, placement, label})
    return {
      onPlay: (event: {target: unknown}) => tracker.play(media(event).duration),
      onTimeUpdate: (event: {target: unknown}) => {
        const {currentTime, duration} = media(event)
        if (typeof currentTime === 'number') tracker.time(currentTime, duration)
      },
      onEnded: (event: {target: unknown}) => tracker.ended(media(event).duration),
    }
  }, [videoId, placement, label])
}
