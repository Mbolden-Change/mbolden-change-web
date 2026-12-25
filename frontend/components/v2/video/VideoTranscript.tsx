import classNames from 'classnames'
import {VIDEO_TRANSCRIPTS} from '@/lib/videoTranscripts'
import styles from './VideoTranscript.module.scss'

type VideoTranscriptProps = {
  playbackId: string
  /** On the teal band the link needs white, large bold text (WCAG AA). */
  onTeal?: boolean
  className?: string
}

/**
 * The words and pictures of a video as text, closed until someone opens it.
 * Renders nothing for a video without a transcript in lib/videoTranscripts.ts.
 */
export default function VideoTranscript({playbackId, onTeal = false, className}: VideoTranscriptProps) {
  const transcript = VIDEO_TRANSCRIPTS[playbackId]
  if (!transcript) return null

  return (
    <details className={classNames(styles.transcript, onTeal && styles.onTeal, className)}>
      <summary className={styles.summary}>{transcript.label}</summary>
      <div className={styles.panel}>
        {transcript.parts.map((part, index) => (
          <div key={index} className={styles.part}>
            {part.scene && <p className={styles.scene}>[{part.scene}]</p>}
            {part.text?.map((line) => <p key={line}>{line}</p>)}
          </div>
        ))}
      </div>
    </details>
  )
}
