import {withoutHelpLanguage} from './SiteAnalytics'

jest.mock('@vercel/analytics/next', () => ({Analytics: () => null}))

describe('Vercel Web Analytics page addresses', () => {
  it('drops the help box language from the address', () => {
    const sent = withoutHelpLanguage({type: 'pageview', url: 'https://www.mboldenchange.org/medi-cal-tracker?utm_source=x#help-zh-hant'})
    expect(sent.url).toBe('https://www.mboldenchange.org/medi-cal-tracker?utm_source=x')
    const other = {type: 'pageview' as const, url: 'https://www.mboldenchange.org/medi-cal-tracker#about'}
    expect(withoutHelpLanguage(other)).toBe(other)
  })
})
