// Jest stand-in for @mux/mux-player-react (an ES module jsdom can't run).
// A plain <video>, so tests can fire playing, waiting, ended and error on it.
import {forwardRef, type ReactEventHandler} from 'react'

type Props = {
  playbackId?: string
  poster?: string
  muted?: boolean
  onPlaying?: ReactEventHandler<HTMLVideoElement>
  onWaiting?: ReactEventHandler<HTMLVideoElement>
  onEnded?: ReactEventHandler<HTMLVideoElement>
  onError?: ReactEventHandler<HTMLVideoElement>
}

const MuxPlayer = forwardRef<HTMLVideoElement, Props>(function MuxPlayer(
  {playbackId, poster, muted, onPlaying, onWaiting, onEnded, onError},
  ref,
) {
  return (
    <video
      ref={ref}
      data-testid="mux-player"
      data-playback-id={playbackId}
      data-poster={poster}
      data-muted={String(muted)}
      onPlaying={onPlaying}
      onWaiting={onWaiting}
      onEnded={onEnded}
      onError={onError}
    />
  )
})

export default MuxPlayer
