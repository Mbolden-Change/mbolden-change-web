'use client'

import { useEffect } from 'react'

export const SIMULATOR_PATH = '/simulator'

export const isSimulatorPath = (pathname) => pathname.replace(/\/+$/, '') === SIMULATOR_PATH

/**
 * /simulator is the only page with a Content-Security-Policy, and the policy
 * arrives with the page's document. An in-site link normally changes page
 * without loading a document, so the simulator would open without its policy.
 * This sits in the site layout and lets the browser follow every same-site
 * link to /simulator as a normal navigation instead. It renders nothing.
 *
 * (Leaving the simulator is handled inside it, in Simulator.jsx, which also
 * reloads once if it is ever reached some other way.)
 */
export default function SimulatorLinks() {
  useEffect(() => {
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const link = e.target.closest ? e.target.closest('a[href]') : null
      if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return
      const url = new URL(link.href, window.location.href)
      if (url.origin !== window.location.origin || !isSimulatorPath(url.pathname) || isSimulatorPath(window.location.pathname)) return
      e.preventDefault()
      window.location.assign(url.href)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])
  return null
}
