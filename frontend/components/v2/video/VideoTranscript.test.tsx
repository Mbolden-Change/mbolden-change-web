import {render, screen} from '@testing-library/react'
import VideoTranscript from './VideoTranscript'
import {VIDEO_TRANSCRIPTS} from '@/lib/videoTranscripts'

test('shows the transcript of a video that has one, closed at first', () => {
  const [id] = Object.keys(VIDEO_TRANSCRIPTS)
  const {container} = render(<VideoTranscript playbackId={id} />)
  expect(screen.getByText(VIDEO_TRANSCRIPTS[id].label)).toBeInTheDocument()
  expect(container.querySelector('details')).not.toHaveAttribute('open')
})

test('renders nothing for a video without a transcript', () => {
  const {container} = render(<VideoTranscript playbackId="unknown" />)
  expect(container).toBeEmptyDOMElement()
})

describe('spoken videos', () => {
  const youTubeId = 'abcdefghijk'
  beforeEach(() => {
    VIDEO_TRANSCRIPTS[youTubeId] = {
      label: 'Read the video transcript',
      parts: [{speaker: 'Minh Ngo', text: ['First line.', 'Second line.']}],
    }
  })
  afterEach(() => {
    delete VIDEO_TRANSCRIPTS[youTubeId]
  })

  test('finds a transcript by YouTube video ID and labels the speaker once', () => {
    render(<VideoTranscript youTubeId={youTubeId} />)
    expect(screen.getByText('Read the video transcript')).toBeInTheDocument()
    expect(screen.getAllByText('Minh Ngo:')).toHaveLength(1)
    expect(screen.getByText('Second line.')).toBeInTheDocument()
  })

  test('in a pop-up the open transcript scrolls in a box the keyboard can reach', () => {
    render(<VideoTranscript youTubeId={youTubeId} scrolls />)
    expect(screen.getByRole('group', {name: 'Video transcript'})).toHaveAttribute('tabindex', '0')
  })
})

test('does not treat built-in object names as videos', () => {
  const {container} = render(<VideoTranscript youTubeId="constructor" />)
  expect(container).toBeEmptyDOMElement()
})
