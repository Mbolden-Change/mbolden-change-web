'use client'

import {useEffect, useRef, type CSSProperties} from 'react'
import {getPilotImage, youTubeEmbedUrl} from './pilotImage'
import type {VideoSource} from './videoSource'
import type {VideoTracking} from '@/lib/videoTracking'
import YouTubeVideo from '../../video/YouTubeVideo'
import MuxVideo from './MuxVideo'
import styles from './PilotDialog.module.scss'

type PilotVideoProps = {
  source: VideoSource
  title: string
  cover: ReturnType<typeof getPilotImage>
  playing: boolean
  /** Where this video sits and its name, for Google Analytics. */
  tracking: VideoTracking
  onPlay: () => void
}

/**
 * Click-to-load YouTube or Mux video for a pilot pop-up. Until someone presses
 * play, only our cover (or a brand panel) is shown and nothing loads from
 * YouTube or Mux. The player sits in an unclipped frame so its controls show.
 */
export default function PilotVideo({source, title, cover, playing, tracking, onPlay}: PilotVideoProps) {
  const frameRef = useRef<HTMLDivElement>(null)

  // Focus lands on the player's frame, not inside the player, so Escape still
  // closes the pop-up; one Tab reaches the player's controls.
  useEffect(() => {
    if (playing) frameRef.current?.focus()
  }, [playing])

  if (playing) {
    return (
      <div
        ref={frameRef}
        className={styles.videoFrame}
        role="group"
        aria-label={title}
        tabIndex={-1}
      >
        {source.kind === 'mux' ? (
          <MuxVideo playbackId={source.playbackId} title={title} poster={cover?.src} tracking={tracking} />
        ) : (
          <YouTubeVideo
            src={youTubeEmbedUrl(source.videoId)}
            videoId={source.videoId}
            title={title}
            tracking={tracking}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        )}
      </div>
    )
  }

  return (
    <button
      type="button"
      className={styles.videoCover}
      onClick={onPlay}
      aria-label={`Play video: ${title}`}
    >
      <span
        className={styles.frame}
        style={cover ? ({'--image-focus': cover.focus} as CSSProperties) : undefined}
      >
        {cover ? (
          <span className={styles.settle}>
            <span className={styles.drift}>
              <img
                src={cover.src}
                srcSet={cover.srcSet}
                sizes="(min-width: 768px) 940px, 100vw"
                alt=""
                loading="lazy"
                className={styles.image}
              />
            </span>
          </span>
        ) : (
          <span className={styles.videoPanel} aria-hidden="true">
            <span className={styles.videoPanelLabel}>Video</span>
            <span className={styles.videoPanelTitle}>{title}</span>
          </span>
        )}
        <span className={styles.playBadge} aria-hidden="true">
          <span className={styles.playIcon} />
        </span>
      </span>
    </button>
  )
}
