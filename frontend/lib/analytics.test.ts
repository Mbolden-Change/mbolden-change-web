import {track} from '@vercel/analytics'
import {
  createTrackerEngagement,
  createTrackerHelpClick,
  funderContactLocation,
  GATEWAY_EMAIL_SELECTOR,
  gatewayEmailLink,
  trackFunderContactClick,
  trackGatewayEmailClick,
  trackTrackerStep,
} from './analytics'
import {CONSENT_KEY, resetGaForTests, saveConsentChoice, startGa} from './ga'

jest.mock('@vercel/analytics', () => ({track: jest.fn()}))

const events = (name: string) =>
  (window.dataLayer ?? [])
    .map((args) => Array.from(args as ArrayLike<unknown>))
    .filter((call) => call[0] === 'event' && call[1] === name)

const setGpc = (value: boolean | undefined) =>
  Object.defineProperty(window.navigator, 'globalPrivacyControl', {value, configurable: true})

const setTimezone = (timeZone: string) =>
  jest.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({timeZone} as Intl.ResolvedDateTimeFormatOptions)

const link = (html: string) => {
  document.body.innerHTML = html
  return document.body.querySelector('a, button')!
}

beforeEach(() => {
  resetGaForTests()
  window.dataLayer = undefined
  window.gtag = undefined
  window.localStorage.clear()
  window.history.replaceState(null, '', '/legal-providers')
  setGpc(undefined)
  setTimezone('America/Los_Angeles')
})

afterEach(() => jest.restoreAllMocks())

describe('the Gateway Fund email link selector', () => {
  it('matches a link whose href starts with the address', () => {
    expect(GATEWAY_EMAIL_SELECTOR).toBe('a[href^="mailto:gatewayfund@mboldenchange.org" i]')
    const plain = link('<a href="mailto:gatewayfund@mboldenchange.org">gatewayfund@mboldenchange.org</a>')
    expect(gatewayEmailLink(plain)).toBe(plain)
    const withSubject = link('<a href="mailto:gatewayfund@mboldenchange.org?subject=Access%20code">Email us</a>')
    expect(gatewayEmailLink(withSubject)).toBe(withSubject)
    const mixedCase = link('<a href="mailto:GatewayFund@mBOLDenChange.org">Email us</a>')
    expect(gatewayEmailLink(mixedCase)).toBe(mixedCase)
  })

  it('matches a click on something inside the link', () => {
    const anchor = link('<a href="mailto:gatewayfund@mboldenchange.org"><strong>Email</strong></a>')
    expect(gatewayEmailLink(anchor.querySelector('strong'))).toBe(anchor)
  })

  it('ignores every other link and click', () => {
    expect(gatewayEmailLink(link('<a href="mailto:info@mboldenchange.org">Email</a>'))).toBeNull()
    expect(gatewayEmailLink(link('<a href="/legal-providers">gatewayfund@mboldenchange.org</a>'))).toBeNull()
    expect(gatewayEmailLink(link('<a href="https://example.org/?to=mailto:gatewayfund@mboldenchange.org">x</a>'))).toBeNull()
    expect(gatewayEmailLink(link('<button>gatewayfund@mboldenchange.org</button>'))).toBeNull()
    expect(gatewayEmailLink(document)).toBeNull()
    expect(gatewayEmailLink(null)).toBeNull()
  })
})

describe('trackGatewayEmailClick', () => {
  it('sends the page and nothing about the email', () => {
    startGa()
    trackGatewayEmailClick('/legal-providers')
    expect(events('gateway_provider_email')).toHaveLength(1)
    // page_location and page_referrer are the cleaned addresses every event carries.
    expect(events('gateway_provider_email')[0][2]).toEqual({
      page: '/legal-providers',
      page_location: 'http://localhost/legal-providers',
      page_referrer: '',
    })
    expect(track).toHaveBeenCalledTimes(1)
    expect(track).toHaveBeenCalledWith('Gateway Email Click', {page: '/legal-providers'})
    expect(JSON.stringify([events('gateway_provider_email'), (track as jest.Mock).mock.calls])).not.toMatch(
      /gatewayfund|mailto|subject|@/i,
    )
  })

  it('sends nothing to Google after Decline', () => {
    window.localStorage.setItem(CONSENT_KEY, 'denied')
    startGa()
    trackGatewayEmailClick('/legal-providers')
    expect(events('gateway_provider_email')).toHaveLength(0)
    // Vercel Web Analytics is cookieless and gets the click whatever the consent state.
    expect(track).toHaveBeenCalledWith('Gateway Email Click', {page: '/legal-providers'})
  })

  it('sends nothing to Google with Global Privacy Control on, even after Accept', () => {
    setGpc(true)
    window.localStorage.setItem(CONSENT_KEY, 'granted')
    startGa()
    trackGatewayEmailClick('/legal-providers')
    expect(events('gateway_provider_email')).toHaveLength(0)
    // Vercel Web Analytics is cookieless and gets the click whatever the consent state.
    expect(track).toHaveBeenCalledWith('Gateway Email Click', {page: '/legal-providers'})
  })

  it('sends nothing to Google while a visitor is still being asked, and sends after Accept', () => {
    setTimezone('Europe/Berlin')
    startGa()
    trackGatewayEmailClick('/legal-providers')
    expect(events('gateway_provider_email')).toHaveLength(0)
    // Vercel Web Analytics is cookieless and gets the click whatever the consent state.
    expect(track).toHaveBeenCalledWith('Gateway Email Click', {page: '/legal-providers'})
    saveConsentChoice('granted')
    trackGatewayEmailClick('/legal-providers')
    expect(events('gateway_provider_email')).toHaveLength(1)
    expect(track).toHaveBeenCalledTimes(2)
  })
})

describe('funder contact links', () => {
  it('reads where the clicked link sits, and ignores other links', () => {
    document.body.innerHTML =
      '<a id="a" data-funder-contact="process_loop" href="mailto:sue@mboldenchange.org"><span>Talk with us</span></a><a id="b" href="mailto:sue@mboldenchange.org">sue</a>'
    expect(funderContactLocation(document.querySelector('#a span'))).toBe('process_loop')
    expect(funderContactLocation(document.querySelector('#b'))).toBeNull()
    expect(funderContactLocation(null)).toBeNull()
  })

  it('sends the location and nothing about the email', () => {
    startGa()
    trackFunderContactClick('partner_section')
    expect(events('funder_contact_click')).toHaveLength(1)
    expect(events('funder_contact_click')[0][2]).toMatchObject({location: 'partner_section'})
    expect(track).toHaveBeenCalledWith('Funder Contact Click', {location: 'partner_section'})
    expect(JSON.stringify([events('funder_contact_click'), (track as jest.Mock).mock.calls])).not.toMatch(
      /mailto|subject|@/i,
    )
  })

  it('sends nothing to Google after Decline, and still counts the click in Vercel', () => {
    window.localStorage.setItem(CONSENT_KEY, 'denied')
    startGa()
    trackFunderContactClick('process_loop')
    expect(events('funder_contact_click')).toHaveLength(0)
    expect(track).toHaveBeenCalledWith('Funder Contact Click', {location: 'process_loop'})
  })
})

describe('tracker_engaged', () => {
  const page = () => {
    document.body.innerHTML =
      '<button id="next">Next</button><a id="about" href="#about"><span>About this tracker and its sources</span></a>' +
      '<a id="mail" href="mailto:info@mboldenchange.org">info@mboldenchange.org</a><a id="other" href="mailto:sue@mboldenchange.org">sue</a>'
    return (selector: string) => document.querySelector(selector)
  }

  it('sends nothing until the third different step, then once and never again', () => {
    startGa()
    const engagement = createTrackerEngagement()
    engagement.step(1)
    engagement.step(2)
    engagement.step(1)
    engagement.step(2)
    expect(events('tracker_engaged')).toHaveLength(0)
    engagement.step(5)
    expect(events('tracker_engaged')).toHaveLength(1)
    expect(events('tracker_engaged')[0][2]).toMatchObject({trigger: 'steps'})
    const $ = page()
    engagement.step(6)
    engagement.click($('#about'))
    engagement.click($('#mail'))
    expect(events('tracker_engaged')).toHaveLength(1)
  })

  it('reports About when it comes first', () => {
    startGa()
    const $ = page()
    const engagement = createTrackerEngagement()
    engagement.click($('#next'))
    engagement.click($('#other'))
    engagement.click(null)
    expect(events('tracker_engaged')).toHaveLength(0)
    engagement.click($('#about span'))
    engagement.click($('#mail'))
    ;[1, 2, 3].forEach(engagement.step)
    expect(events('tracker_engaged')).toHaveLength(1)
    expect(events('tracker_engaged')[0][2]).toMatchObject({trigger: 'about'})
  })

  it('reports the feedback email link when it comes first, without the address', () => {
    startGa()
    const $ = page()
    const engagement = createTrackerEngagement()
    engagement.click($('#mail'))
    engagement.click($('#about'))
    expect(events('tracker_engaged')).toHaveLength(1)
    expect(events('tracker_engaged')[0][2]).toMatchObject({trigger: 'feedback'})
    expect(JSON.stringify(events('tracker_engaged')[0][2])).not.toMatch(/mailto|info@/i)
  })

  it('counts again on the next page view', () => {
    startGa()
    const $ = page()
    createTrackerEngagement().click($('#about'))
    createTrackerEngagement().click($('#mail'))
    expect(events('tracker_engaged').map((call) => (call[2] as {trigger: string}).trigger)).toEqual(['about', 'feedback'])
  })

  it('sends only the trigger and the page address', () => {
    startGa()
    createTrackerEngagement().click(page()('#about'))
    expect(Object.keys(events('tracker_engaged')[0][2] as object).sort()).toEqual(['page_location', 'page_referrer', 'trigger'])
  })

  it('sends nothing with Global Privacy Control on', () => {
    setGpc(true)
    startGa()
    const engagement = createTrackerEngagement()
    ;[1, 2, 3].forEach(engagement.step)
    expect(events('tracker_engaged')).toHaveLength(0)
  })

  it('sends nothing after Decline in an EU time zone, or before a choice there', () => {
    setTimezone('Europe/Paris')
    startGa()
    createTrackerEngagement().click(page()('#about'))
    saveConsentChoice('denied')
    createTrackerEngagement().click(page()('#mail'))
    expect(events('tracker_engaged')).toHaveLength(0)
  })

  it('leaves the Vercel step event as it was: once per step per visit', () => {
    startGa()
    trackTrackerStep(4)
    trackTrackerStep(4)
    trackTrackerStep(7)
    expect((track as jest.Mock).mock.calls.filter((call) => call[0] === 'Tracker Step')).toEqual([
      ['Tracker Step', {step: 4}],
      ['Tracker Step', {step: 7}],
    ])
    expect(events('tracker_engaged')).toHaveLength(0)
  })
})

describe('tracker_help_click', () => {
  const page = () => {
    document.body.innerHTML =
      '<a id="tel" href="tel:+18888043536" data-tracker-help>888-804-3536</a>' +
      '<a id="changes" href="https://healthconsumer.org/medi-cal-changes-and-what-you-need-to-know/" data-tracker-help><span>read</span></a>' +
      '<a id="about" href="#about">About</a><a id="mail" href="mailto:info@mboldenchange.org">info</a><button id="next">Next</button>'
    return (selector: string) => document.querySelector(selector)
  }

  it('sends one event for the first help link, with nothing saying which link, and never again', () => {
    startGa()
    const $ = page()
    const helpClick = createTrackerHelpClick()
    helpClick($('#next'))
    helpClick($('#about'))
    helpClick(null)
    expect(events('tracker_help_click')).toHaveLength(0)
    helpClick($('#changes span'))
    helpClick($('#tel'))
    helpClick($('#changes'))
    expect(events('tracker_help_click')).toHaveLength(1)
    const sent = JSON.stringify(events('tracker_help_click')[0].slice(2))
    expect(sent).not.toMatch(/888|tel:|healthconsumer|link|read/i)
  })

  it('counts again on the next page view', () => {
    startGa()
    const $ = page()
    createTrackerHelpClick()($('#tel'))
    createTrackerHelpClick()($('#tel'))
    expect(events('tracker_help_click')).toHaveLength(2)
  })

  it('never sends or counts toward tracker_engaged, and tracker_engaged never sends it', () => {
    startGa()
    const $ = page()
    const engagement = createTrackerEngagement()
    const helpClick = createTrackerHelpClick()
    for (const id of ['#tel', '#changes']) {
      engagement.click($(id))
      helpClick($(id))
    }
    expect(events('tracker_engaged')).toHaveLength(0)
    engagement.step(1)
    engagement.step(2)
    expect(events('tracker_engaged')).toHaveLength(0)
    engagement.step(3)
    helpClick($('#about'))
    helpClick($('#mail'))
    expect(events('tracker_engaged')).toHaveLength(1)
    expect(events('tracker_engaged')[0][2]).toMatchObject({trigger: 'steps'})
    expect(events('tracker_help_click')).toHaveLength(1)
  })

  it('sends nothing with Global Privacy Control on', () => {
    setGpc(true)
    startGa()
    createTrackerHelpClick()(page()('#tel'))
    expect(events('tracker_help_click')).toHaveLength(0)
  })
})
