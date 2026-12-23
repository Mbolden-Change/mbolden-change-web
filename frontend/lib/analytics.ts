import { track } from '@vercel/analytics';
import { gaEvent } from './ga';

export type AnalyticsLocation =
  | 'header'
  | 'hero'
  | 'impact-hero'
  | 'footer'
  | 'popup'
  | 'text-media'
  | string;

type LinkLike = {
  title?: string | null;
  url?: string | null;
  text?: string | null;
};

/** Heuristic for CMS CTAs that point at donate without a dedicated donate field. */
export function isDonateCta(link?: LinkLike | null): boolean {
  if (!link) return false;
  const haystack = `${link.title ?? ''} ${link.url ?? ''} ${link.text ?? ''}`.toLowerCase();
  return haystack.includes('donate');
}

/** `placement` tells apart two buttons in the same location, such as the phone header's Donate. */
export function trackDonateClick(location: AnalyticsLocation, extra?: { placement: string }) {
  track('Donate Click', { location, ...extra });
  // Google Analytics gets the same click: the placement, or the location where there is none.
  gaEvent('donate_click', { placement: extra?.placement ?? location });
}

/** A completed donation, as Zeffy's form reports it. The fund only: no amount and no donor details. */
export function trackDonationComplete(fund: string) {
  track('Donation Complete', { fund });
}

/** The first press of play on a click-to-play video. `placement` is the section it sits in, such as year-in-review. */
export function trackVideoPlay(placement: string) {
  track('Video Play', { placement });
}

export function trackNewsletterSignup(location: AnalyticsLocation) {
  track('Newsletter Signup', { location });
}

// Site search. The query is sent only when a search finds nothing, so we can
// see what people look for and don't find. Clicks never carry the query.
const reportedQueries = new Set<string>();

/** Lowercased, trimmed and cut to 60 characters. */
export function normalizeSearchQuery(query: string) {
  return query.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 60);
}

/** Once per query per visit. */
export function trackSearchNoResults(query: string) {
  const normalized = normalizeSearchQuery(query);
  if (!normalized || reportedQueries.has(normalized)) return;
  reportedQueries.add(normalized);
  track('Search No Results', { query: normalized });
}

export function trackSearchResultClick(group: string) {
  track('Search Result Click', { group });
}

// Clicks on the Gateway Fund email link, anywhere on the site.
const GATEWAY_EMAIL_HREF = 'mailto:gatewayfund@mboldenchange.org';

/** Matches the link however it is written in the CMS or in code (case, ?subject=…). */
export const GATEWAY_EMAIL_SELECTOR = `a[href^="${GATEWAY_EMAIL_HREF}" i]`;

/** The Gateway Fund email link that was clicked, or null for any other click. */
export function gatewayEmailLink(target: EventTarget | null): Element | null {
  return target instanceof Element ? target.closest(GATEWAY_EMAIL_SELECTOR) : null;
}

/**
 * Sends the page the click happened on and nothing else: no address, no
 * subject. Vercel Web Analytics has no cookies and always gets the click, like
 * its other events. Google Analytics gets nothing after Decline or with Global
 * Privacy Control on.
 */
export function trackGatewayEmailClick(pathname: string) {
  track('Gateway Email Click', { page: pathname });
  gaEvent('gateway_provider_email', { page: pathname });
}

// Clicks on the links that open an email to the Advancement contact.
export type FunderContactLocation = 'process_loop' | 'partner_section'

/** On the link itself: `data-funder-contact="process_loop"`. */
export const FUNDER_CONTACT_ATTRIBUTE = 'data-funder-contact'

/** Where the clicked funder contact link sits, or null for any other click. */
export function funderContactLocation(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null
  return target.closest(`a[${FUNDER_CONTACT_ATTRIBUTE}]`)?.getAttribute(FUNDER_CONTACT_ATTRIBUTE) || null
}

/**
 * Sends where the link sits and nothing else: no address, no subject. Vercel
 * Web Analytics always gets the click. Google Analytics gets nothing after
 * Decline or with Global Privacy Control on.
 */
export function trackFunderContactClick(location: FunderContactLocation | string) {
  track('Funder Contact Click', { location });
  gaEvent('funder_contact_click', { location });
}

// The Bay Area Medi-Cal Enrollment Tracker (/medi-cal-tracker) and its
// homepage block. These three go to Vercel Web Analytics only, like the search
// events: which step, which view and which link, and nothing about the visitor.
const reportedTrackerSteps = new Set<number>();

/** A timeline step was opened: 0 to 11. Once per step per visit. */
export function trackTrackerStep(step: number) {
  if (reportedTrackerSteps.has(step)) return;
  reportedTrackerSteps.add(step);
  track('Tracker Step', { step });
}

export function trackTrackerLens(lens: 'language' | 'undocumented') {
  track('Tracker Lens', { lens });
}

/** A click on the homepage block: its map or one of its two buttons. */
export function trackTrackerFeatureClick(target: 'map' | 'primary' | 'secondary') {
  track('Tracker Feature Click', { target });
}

// Google Analytics: one `tracker_engaged` per page view of the tracker, for
// the Google Ad Grants conversion. Vercel Web Analytics gets nothing new.
export type TrackerEngagedTrigger = 'steps' | 'about' | 'feedback'

/** Distinct timeline steps a reader opens before it counts as engaged. */
export const TRACKER_ENGAGED_STEPS = 3

/** The tracker's feedback email link, however the address is cased or extended (?subject=…). */
export const TRACKER_FEEDBACK_SELECTOR = 'a[href^="mailto:info@mboldenchange.org" i]'
/** The links that open "About this tracker and its sources". */
export const TRACKER_ABOUT_SELECTOR = 'a[href="#about"]'

/**
 * One per page view: call it when the tracker mounts. The event goes out the
 * first time the reader has opened three different steps, opens About or
 * clicks the feedback email link, and never again on that page view. It
 * carries which of the three came first and nothing else: no county, language
 * or view. Google Analytics gets nothing after Decline or with Global Privacy
 * Control on.
 */
export function createTrackerEngagement() {
  const opened = new Set<number>()
  let sent = false
  const send = (trigger: TrackerEngagedTrigger) => {
    if (sent) return
    sent = true
    gaEvent('tracker_engaged', {trigger})
  }
  return {
    /** A timeline step was opened. The step the page starts on is never reported here. */
    step(step: number) {
      opened.add(step)
      if (opened.size >= TRACKER_ENGAGED_STEPS) send('steps')
    },
    /** A click anywhere in the tracker: counts only on the About and feedback links. */
    click(target: EventTarget | null) {
      if (!(target instanceof Element)) return
      if (target.closest(TRACKER_ABOUT_SELECTOR)) send('about')
      else if (target.closest(TRACKER_FEEDBACK_SELECTOR)) send('feedback')
    },
  }
}

// Google Analytics: one `tracker_help_click` per page view of the tracker,
// for the "Worried about your own Medi-Cal?" box. It is separate from
// `tracker_engaged` and never counts toward it.

/** On each link in the help box. */
export const TRACKER_HELP_SELECTOR = 'a[data-tracker-help]'

/**
 * One per page view: call it when the tracker mounts, then pass it every
 * click. The event goes out the first time the reader clicks a link in the
 * help box and never again on that page view. It carries nothing: not which
 * link, not the phone number, not the address. Google Analytics gets nothing
 * after Decline or with Global Privacy Control on.
 */
export function createTrackerHelpClick() {
  let sent = false
  return (target: EventTarget | null) => {
    if (sent || !(target instanceof Element) || !target.closest(TRACKER_HELP_SELECTOR)) return
    sent = true
    gaEvent('tracker_help_click')
  }
}
