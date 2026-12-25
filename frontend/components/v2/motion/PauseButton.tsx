'use client'

import classNames from 'classnames'
import {useAnimationsPaused} from './useAnimationsPaused'
import styles from './PauseButton.module.scss'

type PauseButtonProps = {
  /** On black, teal and other dark sections. */
  onDark?: boolean
  className?: string
}

/**
 * The site's one pause control for looping animation. Icon only, with a 44px
 * tap area. It sits in the bottom-right corner of the nearest positioned
 * parent, so give the moving block `position: relative`. Pausing here pauses
 * every animated block that reads useAnimationsPaused, and the choice is
 * saved in the browser. Hidden when the device asks for reduced motion.
 */
export default function PauseButton({onDark = false, className}: PauseButtonProps) {
  const [paused, setPaused] = useAnimationsPaused()

  return (
    <button
      type="button"
      className={classNames(styles.button, onDark && styles.onDark, className)}
      aria-label={paused ? 'Play the animation' : 'Pause the animation'}
      onClick={() => setPaused(!paused)}
    >
      <svg className={styles.icon} width="14" height="16" viewBox="0 0 14 16" aria-hidden="true" focusable="false">
        {paused ? <path d="M1 0 L14 8 L1 16 Z" /> : <path d="M0 0 H5 V16 H0 Z M9 0 H14 V16 H9 Z" />}
      </svg>
    </button>
  )
}
