import type {IframeHTMLAttributes} from 'react'
import type {VideoEmbed} from '@/lib/parseVideoUrl'
import type {VideoTracking} from '@/lib/videoTracking'
import YouTubeVideo from './YouTubeVideo'

type EmbeddedVideoProps = Omit<IframeHTMLAttributes<HTMLIFrameElement>, 'src'> & {
  embed: VideoEmbed
  title: string
  tracking: VideoTracking
}

/**
 * A video from a pasted YouTube or Vimeo link, shown in the page as it loads.
 * YouTube is tracked in Google Analytics. Vimeo plays as before, untracked:
 * its player reports nothing to the page without Vimeo's own script.
 */
export default function EmbeddedVideo({embed, title, tracking, ...iframeProps}: EmbeddedVideoProps) {
  if (embed.platform === 'youtube') {
    return <YouTubeVideo src={embed.embedUrl} videoId={embed.videoId} title={title} tracking={tracking} {...iframeProps} />
  }
  return <iframe src={embed.embedUrl} title={title} {...iframeProps} />
}
