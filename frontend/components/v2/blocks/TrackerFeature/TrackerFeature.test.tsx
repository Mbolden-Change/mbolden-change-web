import {render, screen} from '@testing-library/react'
import TrackerFeature from './TrackerFeature'

jest.mock('@vercel/analytics', () => ({track: jest.fn()}))

const block = {
  _type: 'trackerFeature' as const,
  enabled: true,
  eyebrow: 'Bay Area Medi-Cal Enrollment Tracker · Beta',
  headline: 'Health Equity Starts with Staying Covered',
  body: 'First paragraph.\n\nSecond paragraph.',
  primaryLink: {_type: 'internalOrExternalLink' as const, title: 'Explore the tracker', isExternalLink: true, url: '/medi-cal-tracker'},
  secondaryLink: {
    _type: 'internalOrExternalLink' as const,
    title: 'See our health equity work',
    isExternalLink: true,
    url: '/what-were-tackling#health-access',
  },
  mapCaption: 'Undocumented children on Medi-Cal, change since January 2025',
}

describe('TrackerFeature', () => {
  it('shows the copy, both buttons and the map as a link to the tracker', () => {
    render(<TrackerFeature {...block} />)
    expect(screen.getByRole('heading', {level: 2, name: block.headline})).toBeInTheDocument()
    expect(screen.getByText('First paragraph.')).toBeInTheDocument()
    expect(screen.getByText('Second paragraph.')).toBeInTheDocument()
    expect(screen.getByRole('link', {name: 'Explore the tracker'})).toHaveAttribute('href', '/medi-cal-tracker')
    expect(screen.getByRole('link', {name: /See our health equity work/})).toHaveAttribute('href', '/what-were-tackling#health-access')
    expect(screen.getByRole('link', {name: /Open the Bay Area Medi-Cal Enrollment Tracker/})).toHaveAttribute('href', '/medi-cal-tracker')
    expect(screen.getByText(block.mapCaption)).toBeInTheDocument()
  })

  it('shows nothing when it is switched off', () => {
    const {container} = render(<TrackerFeature {...block} enabled={false} />)
    expect(container).toBeEmptyDOMElement()
  })
})
