import classNames from 'classnames'
import type {CampaignBanner as CampaignBannerType} from '@/sanity/types'
import {LinkAtom} from '@/components/atoms/Link'
import {getReferenceWithSlug, isRenderableInternalOrExternalLink, opensInNewTab} from '@/utils/internalOrExternalLink'
import StickyBannerOffset from './StickyBannerOffset'
import styles from './CampaignBanner.module.scss'

/**
 * Campaign strip for any page; nothing shows while it's switched off in Studio.
 * Yellow and not sticky unless Studio says otherwise, so banners saved before
 * those options existed look the same.
 */
export default function CampaignBanner({enabled, heading, text, link, color, sticky}: CampaignBannerType) {
  if (!enabled || !(heading?.trim() || text?.trim())) return null
  const showLink = isRenderableInternalOrExternalLink(link)
  // Opens where Studio's “Open in” says; a new tab gets ↗.
  const newTab = opensInNewTab(link)
  // A trailing arrow in the label is decoration, hidden from screen readers.
  const label = link?.title?.replace(/\s*→\s*$/, '')
  const arrow = label !== link?.title

  return (
    <div
      role="region"
      aria-label="Announcement"
      className={classNames(styles.banner, color === 'fuchsia' && styles.fuchsia, sticky && styles.sticky)}
    >
      {sticky && <StickyBannerOffset />}
      <div className={classNames(styles.wrap, styles.bannerInner)}>
        <p className={styles.bannerText}>
          {heading && <strong className={styles.bannerLead}>{heading}</strong>} {text}
        </p>
        {showLink && link && (
          <LinkAtom
            anchor={link.anchor}
            isExternalLink={link.isExternalLink}
            reference={getReferenceWithSlug(link)}
            url={link.url}
            target={newTab ? '_blank' : undefined}
            title={link.title}
            className={styles.bannerLink}
          >
            {label}
            {arrow && <span aria-hidden="true"> →</span>}
            {newTab && <span aria-hidden="true"> ↗</span>}
          </LinkAtom>
        )}
      </div>
    </div>
  )
}
