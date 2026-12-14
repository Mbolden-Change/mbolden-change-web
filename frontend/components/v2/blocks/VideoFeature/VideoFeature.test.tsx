import {fireEvent, render, screen} from '@testing-library/react'
import {track} from '@vercel/analytics'
import VideoFeature from './VideoFeature'
import {PageBuilder} from '@/components/PageBuilder'

jest.mock('@vercel/analytics', () => ({track: jest.fn()}))
jest.mock('@/sanity/lib/image', () => ({urlFor: jest.fn(), getDimensionsFromRef: () => ({})}))

const block = {
  _type: 'videoFeature' as const,
  enabled: true,
  sectionId: 'year-in-review',
  eyebrow: '2026 Year in Review',
  headline: 'Our first full year as mBOLDen Change',
  body: "Here's what we started this year, and the people who helped make it happen.",
  muxPlaybackId: 'I01MlPfH2QmkbiTVKEujaeYOwhZXT4npaK201W00J00s8jI',
  button: {_type: 'internalOrExternalLink' as const, title: 'Join us in 2027', isExternalLink: true, url: '/donate'},
  background: 'teal' as const,
}

describe('VideoFeature', () => {
  beforeEach(() => jest.mocked(track).mockClear())

  it('shows the section under its Section ID with the copy, a cover and the button', () => {
    const {container} = render(<VideoFeature {...block} />)
    const section = container.querySelector('section')
    expect(section).toHaveAttribute('id', 'year-in-review')
    expect(screen.getByText('2026 Year in Review')).toBeInTheDocument()
    expect(screen.getByRole('heading', {level: 2, name: block.headline})).toBeInTheDocument()
    expect(screen.getByText(block.body)).toBeInTheDocument()
    expect(screen.getByRole('link', {name: 'Join us in 2027'})).toHaveAttribute('href', '/donate')
    expect(screen.getByRole('button', {name: `Play video: ${block.headline}`})).toBeInTheDocument()
  })

  it('loads no player until play is pressed, then reports one Video Play', () => {
    render(<VideoFeature {...block} />)
    expect(screen.queryByTestId('mux-player')).not.toBeInTheDocument()
    expect(track).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', {name: /Play video/}))
    expect(screen.getByTestId('mux-player')).toBeInTheDocument()
    expect(track).toHaveBeenCalledTimes(1)
    expect(track).toHaveBeenCalledWith('Video Play', {placement: 'year-in-review'})
  })

  it('reports a Donate Click when the button goes to the Donate page', () => {
    render(<VideoFeature {...block} />)
    fireEvent.click(screen.getByRole('link', {name: 'Join us in 2027'}))
    expect(track).toHaveBeenCalledWith('Donate Click', {location: 'video-feature', placement: 'year-in-review'})
  })

  it('reports no Donate Click for a button that goes elsewhere', () => {
    render(<VideoFeature {...block} button={{...block.button, url: '/who-we-are'}} />)
    fireEvent.click(screen.getByRole('link', {name: 'Join us in 2027'}))
    expect(track).not.toHaveBeenCalled()
  })

  it('shows nothing when it is switched off or never switched on', () => {
    expect(render(<VideoFeature {...block} enabled={false} />).container).toBeEmptyDOMElement()
    expect(render(<VideoFeature {...block} enabled={undefined} />).container).toBeEmptyDOMElement()
  })

  it('leaves nothing on the page when switched off', () => {
    const {container} = render(<PageBuilder content={[{...block, _key: 'a', enabled: false}] as never} />)
    expect(container.querySelector('main')).toBeEmptyDOMElement()
  })
})
