import {act, fireEvent, render, screen} from '@testing-library/react'
import {HELP_LANGUAGES} from '@/content/medi-cal-tracker/help-languages'
import {createTrackerHelpClick} from '@/lib/analytics'
import {gaEvent} from '@/lib/ga'
import TrackerHelp from './TrackerHelp'

jest.mock('@/lib/ga', () => ({gaEvent: jest.fn()}))
jest.mock('@vercel/analytics', () => ({track: jest.fn()}))

const vietnamese = HELP_LANGUAGES.filter((language) => language.code === 'vi')
const button = (name: string) => screen.getByRole('button', {name})
const heading = () => screen.getByRole('heading', {level: 2})

beforeEach(() => {
  window.history.replaceState(null, '', '/medi-cal-tracker')
  Element.prototype.scrollIntoView = jest.fn()
  window.localStorage.clear()
})

describe('the help box languages', () => {
  it('shows English first, whatever the browser language, with every language as a real button', () => {
    jest.spyOn(window.navigator, 'language', 'get').mockReturnValue('vi-VN')
    render(<TrackerHelp languages={HELP_LANGUAGES} />)
    expect(heading()).toHaveTextContent('Worried about your own Medi-Cal?')
    const buttons = screen.getAllByRole('button')
    expect(buttons.map((item) => [item.textContent, item.getAttribute('lang'), item.getAttribute('aria-pressed')])).toEqual([
      ['English', 'en', 'true'],
      ['Español', 'es', 'false'],
      ['Tiếng Việt', 'vi', 'false'],
      ['繁體中文', 'zh-Hant', 'false'],
      ['简体中文', 'zh-Hans', 'false'],
    ])
    expect(screen.getByRole('group', {name: 'Choose a language'})).toBeInTheDocument()
  })

  it('swaps the heading and body in place, marks the language, tells screen readers and keeps the focus', () => {
    render(<TrackerHelp languages={HELP_LANGUAGES} />)
    for (const language of HELP_LANGUAGES) {
      button(language.name).focus()
      fireEvent.click(button(language.name))
      expect(heading()).toHaveTextContent(language.heading)
      expect(heading().closest('[lang]')).toHaveAttribute('lang', language.code)
      // The words on the page are the copy, character for character (the screen-reader note aside).
      const body = heading().nextElementSibling!.cloneNode(true) as HTMLElement
      body.querySelectorAll('.helpsr').forEach((note) => note.remove())
      expect(body.textContent).toBe(language.body.replace(/[[\]]/g, ''))
      expect(heading().textContent).toBe(language.heading)
      expect(button(language.name)).toHaveAttribute('aria-pressed', 'true')
      expect(button('English')).toHaveAttribute('aria-pressed', 'false')
      expect(button(language.name)).toHaveFocus()
      expect(screen.getByRole('status')).toHaveTextContent(language.heading)
      expect(screen.getByRole('status')).toHaveAttribute('lang', language.code)

      // The phone link is the only link: no language has a guide link.
      expect(screen.getAllByRole('link')).toHaveLength(1)
      expect(screen.getByRole('link', {name: '888-804-3536'})).toHaveAttribute('href', 'tel:+18888043536')
    }
    fireEvent.click(button('English'))
    expect(heading()).toHaveTextContent('Worried about your own Medi-Cal?')
    expect(screen.getByRole('status')).toHaveTextContent('Worried about your own Medi-Cal?')
  })

  it('has no privacy guide sentence or link in English', () => {
    render(<TrackerHelp languages={HELP_LANGUAGES} />)
    const links = screen.getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['888-804-3536', 'read what’s changing in 2027'])
    expect(heading().nextElementSibling).toHaveTextContent(
      'The Health Consumer Alliance offers free legal help to people trying to get or keep their coverage. Call 888-804-3536 or read what’s changing in 2027.',
    )
    expect(document.body.innerHTML).not.toMatch(/immigration|privacy|\.pdf/i)
  })

  it('still turns words in [brackets] into a link to the guide, in a new tab', () => {
    const withGuide = {
      ...vietnamese[0],
      body: `${vietnamese[0].body} Xem [hướng dẫn về Medi-Cal].`,
      guide: 'https://example.org/guide.pdf',
    }
    render(<TrackerHelp languages={[withGuide]} />)
    fireEvent.click(button(withGuide.name))
    const guide = screen.getAllByRole('link')[1]
    expect(guide).toHaveAttribute('href', withGuide.guide)
    expect(guide).toHaveAttribute('target', '_blank')
    expect(guide).toHaveAttribute('rel', 'noopener noreferrer')
    expect(guide).toHaveAttribute('data-tracker-help')
    expect(guide.textContent).toBe('hướng dẫn về Medi-Cal (opens in a new tab)')
  })

  it('remembers nothing and leaves the address alone', () => {
    const cookies = document.cookie
    const {unmount} = render(<TrackerHelp languages={HELP_LANGUAGES} />)
    fireEvent.click(button('Español'))
    expect(window.localStorage).toHaveLength(0)
    expect(window.sessionStorage).toHaveLength(0)
    expect(document.cookie).toBe(cookies)
    expect(window.location.hash).toBe('')
    unmount()
    render(<TrackerHelp languages={HELP_LANGUAGES} />)
    expect(button('English')).toHaveAttribute('aria-pressed', 'true')
  })

  it('opens in the language of a # address and brings the box into view', () => {
    for (const language of HELP_LANGUAGES) {
      window.history.replaceState(null, '', `/medi-cal-tracker#${language.hash}`)
      const {container, unmount} = render(<TrackerHelp languages={HELP_LANGUAGES} />)
      expect(heading()).toHaveTextContent(language.heading)
      expect(button(language.name)).toHaveAttribute('aria-pressed', 'true')
      const box = container.querySelector('section.help') as HTMLElement
      expect((box.scrollIntoView as jest.Mock).mock.contexts).toContain(box)
      unmount()
    }
  })

  it('follows the address when it changes on the page', () => {
    render(<TrackerHelp languages={HELP_LANGUAGES} />)
    act(() => {
      window.history.replaceState(null, '', '/medi-cal-tracker#help-zh-hans')
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(button('简体中文')).toHaveAttribute('aria-pressed', 'true')
  })

  it('offers only the languages it is given: a # address for another one does nothing', () => {
    window.history.replaceState(null, '', '/medi-cal-tracker#help-es')
    render(<TrackerHelp languages={vietnamese} />)
    expect(screen.getAllByRole('button').map((item) => item.textContent)).toEqual(['English', 'Tiếng Việt'])
    expect(heading()).toHaveTextContent('Worried about your own Medi-Cal?')
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled()
    expect(document.body).not.toHaveTextContent('Le preocupa')
  })

  it('has no language row and ignores # addresses when it is given none', () => {
    window.history.replaceState(null, '', '/medi-cal-tracker#help-vi')
    render(<TrackerHelp languages={[]} />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('group')).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(heading()).toHaveTextContent('Worried about your own Medi-Cal?')
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled()
  })

  it('counts one tracker_help_click with no details, for links in any language and never for the buttons', () => {
    render(<TrackerHelp languages={HELP_LANGUAGES} />)
    const helpClick = createTrackerHelpClick()
    for (const language of HELP_LANGUAGES) {
      fireEvent.click(button(language.name))
      helpClick(button(language.name))
    }
    expect(gaEvent).not.toHaveBeenCalled()
    fireEvent.click(button('English'))
    helpClick(screen.getAllByRole('link')[1])
    fireEvent.click(button('Tiếng Việt'))
    helpClick(screen.getByRole('link', {name: '888-804-3536'}))
    expect((gaEvent as jest.Mock).mock.calls).toEqual([['tracker_help_click']])
  })
})
