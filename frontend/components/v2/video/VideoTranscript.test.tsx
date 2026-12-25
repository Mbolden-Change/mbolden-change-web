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
