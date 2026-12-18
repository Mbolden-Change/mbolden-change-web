import classNames from 'classnames'
import {PortableTextBlock} from 'next-sanity'
import type {TextMedia as TextMediaType} from '@/sanity/types'
import type {PageBuilderBlockLayoutProps} from '@/lib/pageBuilderLayout'
import {
  shouldSectionFlushBottom,
  shouldTextMediaFlushTop,
} from '@/lib/pageBuilderLayout'
import Headline from '@/components/atoms/Headline'
import SanityNextImage from '@/components/SanityNextImage'
import PortableTextComponent from '@/components/PortableTextComponent'
import {deriveTextMedia} from './deriveTextMedia'
import TextMediaCtas from './TextMediaCtas'
import FeaturedPilot from './FeaturedPilot'
import PilotDialog from './PilotDialog'
import EmbeddedVideo from '../../video/EmbeddedVideo'
import {videoLabel} from '@/lib/videoTracking'
import styles from './TextMedia.module.scss'

type TextMediaProps = TextMediaType &
  PageBuilderBlockLayoutProps & {
    /** Render without the outer section shell — e.g. embedded inside a tab. */
    nested?: boolean
    /** Heading level, so nested usage keeps a valid document outline. */
    headingTag?: 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
    _key?: string
  }

const TextMedia = ({
  headline,
  eyebrow,
  subtitle,
  sectionId,
  textBody,
  ctas,
  isLastBlock,
  prevBlockType,
  nested = false,
  headingTag = 'h2',
  // For search engines only (JSON-LD). Never rendered or passed on.
  searchSummary: _searchSummary,
  _key: blockKey,
  ...rest
}: TextMediaProps) => {
  void _searchSummary
  if (rest.appearance === 'pilotDialog' && !nested) {
    return (
      <PilotDialog
        headline={headline}
        eyebrow={eyebrow}
        subtitle={subtitle}
        sectionId={sectionId}
        textBody={textBody}
        ctas={ctas}
        {...rest}
      />
    )
  }

  if (rest.appearance === 'featuredPilot' && !nested) {
    return (
      <FeaturedPilot
        headline={headline}
        eyebrow={eyebrow}
        subtitle={subtitle}
        sectionId={sectionId}
        textBody={textBody}
        ctas={ctas}
        headingTag={headingTag}
        _key={blockKey}
        {...rest}
      />
    )
  }

  const derived = deriveTextMedia({headline, textBody, ctas, ...rest})
  const flushBottom = !nested && shouldSectionFlushBottom(isLastBlock)
  const flushTop = !nested && shouldTextMediaFlushTop(prevBlockType)

  return (
    <section
      id={sectionId || undefined}
      className={classNames(
        styles.wrapper,
        nested && styles.nested,
        derived.isMediaLeft && styles.mediaLeft,
        derived.mobileMediaFirst ? styles.mobileMediaFirst : styles.mobileTextFirst,
        flushBottom && styles.flushBottom,
        flushTop && styles.flushTop,
      )}
      aria-label={headline}
    >
      <div className={styles.inner}>
        <div className={styles.copy}>
          {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
          <Headline tag={headingTag} text={headline} className={styles.headline} />
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          <PortableTextComponent value={textBody as PortableTextBlock[]} />

          {ctas && ctas.length > 0 && <TextMediaCtas ctas={ctas} />}
        </div>

        {derived.hasMedia && (
          <div className={styles.media}>
            {derived.showVideo && derived.videoEmbed && (
              <div
                className={classNames(
                  styles.mediaFrame,
                  styles.videoFrame,
                  derived.videoEmbed.isShort && styles.mediaFrameShort,
                )}
              >
                <EmbeddedVideo
                  embed={derived.videoEmbed}
                  title={derived.iframeTitle}
                  tracking={{
                    placement: `textMedia:${sectionId || blockKey || 'block'}`,
                    label: videoLabel(headline),
                  }}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            )}
            {derived.showImage && derived.image && (
              <div className={classNames(styles.mediaFrame, styles.imageFrame)}>
                <div className={styles.imageInner}>
                  <SanityNextImage
                    image={derived.image}
                    fit="cover"
                    className={styles.image}
                    sizes="(min-width: 768px) 50vw, 100vw"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

export default TextMedia
