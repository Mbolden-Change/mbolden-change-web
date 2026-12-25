import classNames from 'classnames'
import {getVideoTranscript} from '@/lib/videoTranscripts'
import styles from './VideoTranscript.module.scss'

type VideoTranscriptProps = {
  /** The video's Mux playback ID. */
  playbackId?: string | null
  /** The video's YouTube video ID. */
  youTubeId?: string | null
  /** On the teal band the link needs white, large bold text (WCAG AA). */
  onTeal?: boolean
  /** On a black background, such as the Resources video pop-up. */
  onDark?: boolean
  /** In a pop-up that can't grow: the open transcript scrolls inside its own box. */
  scrolls?: boolean
  className?: string
}

/**
 * The words and pictures of a video as text, closed until someone opens it.
 * Renders nothing for a video without a transcript in lib/videoTranscripts.ts.
 */
export default function VideoTranscript({
  playbackId,
  youTubeId,
  onTeal = false,
  onDark = false,
  scrolls = false,
  className,
}: VideoTranscriptProps) {
  const transcript = getVideoTranscript(playbackId) ?? getVideoTranscript(youTubeId)
  if (!transcript) return null

  return (
    <details className={classNames(styles.transcript, onTeal && styles.onTeal, onDark && styles.onDark, className)}>
      <summary className={styles.summary}>{transcript.label}</summary>
      <div
        className={classNames(styles.panel, scrolls && styles.scrolls)}
        // A box that scrolls has to be reachable by keyboard.
        {...(scrolls ? {tabIndex: 0, role: 'group', 'aria-label': 'Video transcript'} : {})}
      >
        {transcript.parts.map((part, index) => (
          <div key={index} className={styles.part}>
            {part.scene && <p className={styles.scene}>[{part.scene}]</p>}
            {part.text?.map((line, lineIndex) => (
              <p key={line}>
                {part.speaker && lineIndex === 0 && <strong>{part.speaker}: </strong>}
                {line}
              </p>
            ))}
          </div>
        ))}
      </div>
    </details>
  )
}
