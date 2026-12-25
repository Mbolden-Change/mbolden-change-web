'use client'

import {useCallback, useSyncExternalStore} from 'react'

/** Where the choice is kept in the browser. One key for every animated block on the site. */
export const ANIMATIONS_PAUSED_KEY = 'animations-paused'
const CHANGE_EVENT = 'animations-paused-change'

// Used when the browser blocks storage: the choice then lasts until the page is left.
let fallback = false

function read() {
  try {
    return window.localStorage.getItem(ANIMATIONS_PAUSED_KEY) === '1'
  } catch {
    return fallback
  }
}

function write(paused: boolean) {
  fallback = paused
  try {
    if (paused) window.localStorage.setItem(ANIMATIONS_PAUSED_KEY, '1')
    else window.localStorage.removeItem(ANIMATIONS_PAUSED_KEY)
  } catch {
    // Storage is blocked; the fallback above carries the choice.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

function subscribe(onChange: () => void) {
  // "storage" reports a change made in another tab; the custom event, one made in this tab.
  window.addEventListener('storage', onChange)
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => {
    window.removeEventListener('storage', onChange)
    window.removeEventListener(CHANGE_EVENT, onChange)
  }
}

/**
 * Whether the visitor has paused the site's animations, and a way to change
 * it. The choice is saved in the browser and shared by every animated block,
 * so pausing one pauses them all, on this page and the next.
 */
export function useAnimationsPaused(): [boolean, (paused: boolean) => void] {
  const paused = useSyncExternalStore(subscribe, read, () => false)
  const setPaused = useCallback((value: boolean) => write(value), [])
  return [paused, setPaused]
}
