import {fireEvent, render, screen} from '@testing-library/react'
import PauseButton from './PauseButton'
import {ANIMATIONS_PAUSED_KEY, useAnimationsPaused} from './useAnimationsPaused'

function Block({name}: {name: string}) {
  const [paused] = useAnimationsPaused()
  return <p>{`${name}: ${paused ? 'paused' : 'moving'}`}</p>
}

beforeEach(() => window.localStorage.clear())

test('one press pauses every animated block and saves the choice in the browser', () => {
  render(
    <>
      <Block name="one" />
      <Block name="two" />
      <PauseButton />
    </>,
  )
  expect(screen.getByText('one: moving')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', {name: 'Pause the animation'}))
  expect(screen.getByText('one: paused')).toBeInTheDocument()
  expect(screen.getByText('two: paused')).toBeInTheDocument()
  expect(window.localStorage.getItem(ANIMATIONS_PAUSED_KEY)).toBe('1')

  fireEvent.click(screen.getByRole('button', {name: 'Play the animation'}))
  expect(screen.getByText('two: moving')).toBeInTheDocument()
  expect(window.localStorage.getItem(ANIMATIONS_PAUSED_KEY)).toBeNull()
})

test('a saved pause applies as soon as a block appears', () => {
  window.localStorage.setItem(ANIMATIONS_PAUSED_KEY, '1')
  render(
    <>
      <Block name="one" />
      <PauseButton />
    </>,
  )
  expect(screen.getByText('one: paused')).toBeInTheDocument()
  expect(screen.getByRole('button', {name: 'Play the animation'})).toBeInTheDocument()
})

test('the button names itself and shows no text', () => {
  render(<PauseButton />)
  expect(screen.getByRole('button', {name: 'Pause the animation'})).toHaveTextContent('')
})
