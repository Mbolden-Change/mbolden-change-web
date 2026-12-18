// Jest stand-in for @mux/mux-player-react/lazy (an ES module jsdom can't run).
// A plain <video> with the props the tests check as data attributes, so tests
// can fire play, timeupdate and ended on it.
import type {ReactEventHandler} from 'react'

type Props = {
  playbackId?: string
  metadataVideoTitle?: string
  autoPlay?: boolean | string
  poster?: string
  onPlay?: ReactEventHandler<HTMLVideoElement>
  onTimeUpdate?: ReactEventHandler<HTMLVideoElement>
  onPause?: ReactEventHandler<HTMLVideoElement>
  onVolumeChange?: ReactEventHandler<HTMLVideoElement>
  onEnded?: ReactEventHandler<HTMLVideoElement>
}

export default function MuxPlayer({
  playbackId,
  metadataVideoTitle,
  autoPlay,
  poster,
  onPlay,
  onTimeUpdate,
  onPause,
  onVolumeChange,
  onEnded,
}: Props) {
  return (
    <video
      data-testid="mux-player"
      data-playback-id={playbackId}
      data-video-title={metadataVideoTitle}
      data-autoplay={String(autoPlay)}
      data-poster={poster}
      onPlay={onPlay}
      onTimeUpdate={onTimeUpdate}
      onPause={onPause}
      onVolumeChange={onVolumeChange}
      onEnded={onEnded}
    />
  )
}
