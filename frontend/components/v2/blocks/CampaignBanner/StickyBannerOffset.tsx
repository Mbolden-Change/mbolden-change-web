'use client'

import {useEffect, useRef} from 'react'

const HEIGHT_VAR = '--campaign-banner-height'

/**
 * Reports a sticky banner's height to the page as --campaign-banner-height, so
 * anchor links stop below the header and the banner (see globals.css). Renders
 * an invisible marker inside the banner and measures the banner around it.
 */
export default function StickyBannerOffset() {
  const marker = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const banner = marker.current?.parentElement
    if (!banner) return
    const root = document.documentElement
    const report = () => root.style.setProperty(HEIGHT_VAR, `${banner.offsetHeight}px`)
    report()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(report)
    observer?.observe(banner)
    return () => {
      observer?.disconnect()
      root.style.removeProperty(HEIGHT_VAR)
    }
  }, [])

  return <span ref={marker} hidden />
}
