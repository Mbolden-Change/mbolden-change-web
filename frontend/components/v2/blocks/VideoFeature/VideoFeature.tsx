'use client'

import classNames from 'classnames'
import SkewButton from '@/components/atoms/SkewButton'
import type {PageBuilderBlockLayoutProps} from '@/lib/pageBuilderLayout'
import type {VideoFeature as VideoFeatureType} from '@/sanity/types'
import {trackDonateClick, trackVideoPlay} from '@/lib/analytics'
import {videoLabel} from '@/lib/videoTracking'
import {
  getReferenceWithSlug,
  isDonatePath,
  isRenderableInternalOrExternalLink,
} from '@/utils/internalOrExternalLink'
import HeroVideo from '../ImpactHero/HeroVideo'
import VideoTranscript from '../../video/VideoTranscript'
import {getPilotImage} from '../TextMedia/pilotImage'
import {getMuxPlaybackId} from '../TextMedia/videoSource'
import styles from './VideoFeature.module.scss'

export type VideoFeatureProps = VideoFeatureType &
  Pick<PageBuilderBlockLayoutProps, 'isBeforePageHeading'>

const DEFAULT_SECTION_ID = 'year-in-review'

/** True for a button that goes to the Donate page, as a path or as a page chosen in Studio. */
function pointsToDonate(link: VideoFeatureType['button']) {
  if (!link) return false
  if (link.isExternalLink) return isDonatePath(link.url)
  const slug = getReferenceWithSlug(link)?.slug?.current
  return isDonatePath(`/${slug ?? ''}`)
}

/**
 * A color band with one click-to-play Mux video beside a short text column.
 * Renders nothing while switched off. Its Section ID is the section's id, so
 * /#year-in-review lands here from an email. Above the page's <h1> the headline
 * is a <p>, so the <h1> stays the page's first heading; it still names the section.
 */
export default function VideoFeature({
  enabled,
  sectionId,
  eyebrow,
  headline,
  body,
  muxPlaybackId,
  analyticsLabel,
  cover,
  button,
  background,
  isBeforePageHeading,
}: VideoFeatureProps) {
  const playbackId = getMuxPlaybackId(muxPlaybackId)
  if (enabled !== true || !headline || !playbackId) return null

  const id = sectionId?.trim() || DEFAULT_SECTION_ID
  const headingId = `${id}-heading`
  const onCream = background === 'cream'
  const hasButton = isRenderableInternalOrExternalLink(button)
  const HeadlineTag = isBeforePageHeading ? 'p' : 'h2'

  return (
    <section
      id={id}
      className={classNames(styles.wrapper, onCream ? styles.cream : styles.teal)}
      aria-labelledby={headingId}
    >
      <div className={styles.inner}>
        <div className={styles.head}>
          {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
          <HeadlineTag id={headingId} className={styles.headline}>
            {headline}
          </HeadlineTag>
        </div>
        <div className={styles.video}>
          <HeroVideo
            source={{kind: 'mux', playbackId}}
            title={headline}
            cover={getPilotImage(cover)}
            sizes="(min-width: 900px) 700px, 100vw"
            tracking={{
              placement: `videoFeature:${id}`,
              label: videoLabel(analyticsLabel, headline, cover?.alt),
            }}
            onPlay={() => trackVideoPlay(id)}
          />
        </div>
        {(body || hasButton) && (
          <div className={styles.rest}>
            {body && <p className={styles.body}>{body}</p>}
            {hasButton && button && (
              <SkewButton
                variant={onCream ? 'black' : 'yellow'}
                link={button}
                className={styles.button}
                onClick={() => {
                  if (pointsToDonate(button)) trackDonateClick('video-feature', {placement: id})
                }}
              >
                {button.title}
              </SkewButton>
            )}
          </div>
        )}
        <VideoTranscript playbackId={playbackId} onTeal={!onCream} className={styles.transcript} />
      </div>
    </section>
  )
}
