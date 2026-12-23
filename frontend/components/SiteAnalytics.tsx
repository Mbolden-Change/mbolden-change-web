'use client'

import {Analytics, type BeforeSendEvent} from '@vercel/analytics/next'
import {HELP_LANGUAGE_HASH} from '@/lib/ga'

/** What someone typed into /search?q=… stays out of page-view records. */
export function withoutSearchQuery(event: BeforeSendEvent): BeforeSendEvent {
  try {
    const url = new URL(event.url)
    if (url.pathname !== '/search' || !url.search) return event
    url.search = ''
    return {...event, url: url.toString()}
  } catch {
    return event
  }
}

/** The tracker's #help-vi style addresses say which language someone reads: the # part stays out too. */
export function withoutHelpLanguage(event: BeforeSendEvent): BeforeSendEvent {
  try {
    const url = new URL(event.url)
    if (!HELP_LANGUAGE_HASH.test(url.hash)) return event
    url.hash = ''
    return {...event, url: url.toString()}
  } catch {
    return event
  }
}

/** Vercel Web Analytics, with search queries and the help box's language removed from page addresses. */
export default function SiteAnalytics() {
  return <Analytics beforeSend={(event) => withoutHelpLanguage(withoutSearchQuery(event))} />
}
