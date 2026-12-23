import {render, screen} from '@testing-library/react'
import Timeline from './Timeline'
import type {Timeline as TimelineType} from '@/sanity/types'

const block: TimelineType = {
  _type: 'timeline',
  eyebrow: 'Since 2006',
  heading: 'Our History',
  milestones: [
    {_key: 'a', _type: 'timelineMilestone', year: '2006', title: 'Founded', text: 'We began in a garage.'},
    {_key: 'b', _type: 'timelineMilestone', year: 'Today', title: 'Deepening our impact', text: 'Our work now reaches deeper.'},
  ],
  cta: {_type: 'internalOrExternalLink', isExternalLink: true, url: '/what-were-tackling', title: "See What We're Tackling"},
}

test('renders every milestone in order with the closing button', () => {
  render(<Timeline {...block} />)
  expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
    '2006FoundedWe began in a garage.',
    'TodayDeepening our impactOur work now reaches deeper.',
  ])
  expect(screen.getByRole('link', {name: "See What We're Tackling"})).toHaveAttribute('href', '/what-were-tackling')
})

const withLink = (fields: {linkLabel?: string; linkUrl?: string}): TimelineType => ({
  ...block,
  milestones: [{...block.milestones[0], ...fields}, block.milestones[1]],
})

test('a milestone with both link fields renders a link with that exact address', () => {
  render(
    <Timeline
      {...withLink({linkLabel: 'Watch how we became mBOLDen Change', linkUrl: '#introducing-mbolden-change'})}
    />,
  )
  const link = screen.getByRole('link', {name: 'Watch how we became mBOLDen Change'})
  expect(link.getAttribute('href')).toBe('#introducing-mbolden-change')
  expect(screen.getAllByRole('listitem')[0]).toContainElement(link)
  // The play triangle is decoration, shown for pop-up links only.
  expect(link.querySelector('[aria-hidden="true"]')).not.toBeNull()
})

test('a link to a page has no play triangle', () => {
  render(<Timeline {...withLink({linkLabel: "See What We're Tackling now", linkUrl: '/what-were-tackling'})} />)
  const link = screen.getByRole('link', {name: "See What We're Tackling now"})
  expect(link.getAttribute('href')).toBe('/what-were-tackling')
  expect(link.querySelector('[aria-hidden="true"]')).toBeNull()
})

test.each([
  ['no link fields', {}],
  ['link text only', {linkLabel: 'Watch'}],
  ['link address only', {linkUrl: '#introducing-mbolden-change'}],
  ['blank link fields', {linkLabel: ' ', linkUrl: ' '}],
])('a milestone with %s renders no link', (_name, fields) => {
  render(<Timeline {...withLink(fields)} />)
  // Only the closing button is a link.
  expect(screen.getAllByRole('link')).toHaveLength(1)
  expect(screen.getAllByRole('listitem')[0].textContent).toBe('2006FoundedWe began in a garage.')
})
