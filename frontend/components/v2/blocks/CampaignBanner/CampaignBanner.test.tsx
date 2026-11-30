import {render, screen} from '@testing-library/react'
import CampaignBanner from './CampaignBanner'

test('the campaign banner shows nothing while switched off', () => {
  const {container} = render(
    <CampaignBanner _type="campaignBanner" enabled={false} heading="This season, Give Boldly." />,
  )
  expect(container).toBeEmptyDOMElement()
})

test('a banner link to a site path opens in the same tab, its arrow hidden from screen readers', () => {
  render(
    <CampaignBanner
      _type="campaignBanner"
      enabled
      heading="Thank you, San Francisco Foundation."
      text="As lead funder of the Gateway Fund, they’re helping immigrant youth pay the fee to apply for legal protection."
      link={{
        _type: 'internalOrExternalLink',
        title: 'Learn about the Gateway Fund →',
        isExternalLink: true,
        url: '/what-were-tackling#gateway-fund',
        target: '_self',
      }}
    />,
  )
  const link = screen.getByRole('link', {name: 'Learn about the Gateway Fund'})
  expect(link).toHaveAttribute('href', '/what-were-tackling#gateway-fund')
  expect(link).not.toHaveAttribute('target', '_blank')
  expect(screen.getByText('Thank you, San Francisco Foundation.').tagName).toBe('STRONG')
})

test('a banner saved before the color and sticky options is yellow and not sticky', () => {
  render(<CampaignBanner _type="campaignBanner" enabled heading="This season, Give Boldly." />)
  const banner = screen.getByRole('region', {name: 'Announcement'})
  expect(banner).toHaveClass('banner')
  expect(banner).not.toHaveClass('fuchsia')
  expect(banner).not.toHaveClass('sticky')
})

test('a fuchsia sticky banner keeps its bold lead and reports its height for anchor links', () => {
  const {unmount} = render(
    <CampaignBanner
      _type="campaignBanner"
      enabled
      color="fuchsia"
      sticky
      heading="Donate for Giving Tuesday."
      text="Your gift goes where families need it most."
    />,
  )
  const banner = screen.getByRole('region', {name: 'Announcement'})
  expect(banner).toHaveClass('banner', 'fuchsia', 'sticky')
  expect(screen.getByText('Donate for Giving Tuesday.').tagName).toBe('STRONG')
  expect(document.documentElement.style.getPropertyValue('--campaign-banner-height')).toBe('0px')
  unmount()
  expect(document.documentElement.style.getPropertyValue('--campaign-banner-height')).toBe('')
})
