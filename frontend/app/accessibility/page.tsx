import type {Metadata} from 'next'
import styles from '@/components/v2/blocks/PolicyText/PolicyText.module.scss'
import {shareMetadata} from '@/lib/siteMetadata'

const EMAIL = 'info@mboldenchange.org'

export const metadata: Metadata = shareMetadata(
  'Accessibility',
  'We want everyone to be able to use our websites. What you can expect, and how to reach us if something isn’t working for you.',
  '/accessibility',
)

/**
 * One accessibility page for mboldenchange.org, mboldenaction.org and
 * giveboldly.org. All three footers link here, as they do to the privacy policy.
 */
export default function AccessibilityPage() {
  return (
    <main className={styles.wrapper}>
      <article className={styles.inner}>
        <header className={styles.header}>
          <h1 className={styles.title}>Accessibility</h1>
        </header>
        <div className={styles.body}>
          <p style={{marginTop: '1.5rem'}}>
            We want everyone to be able to use our websites, including people who use a screen reader, a keyboard
            instead of a mouse, voice control or larger text.
          </p>
          <h2>What you can expect</h2>
          <ul>
            <li>You can get around our pages with a keyboard.</li>
            <li>Text stays readable when you zoom in.</li>
            <li>
              You can pause animations that keep moving. If your device is set to reduce motion, they won’t play.
            </li>
            <li>Our homepage videos have written transcripts.</li>
          </ul>
          <h2>We’re still working on it</h2>
          <p>
            We keep working to make our websites fully accessible, guided by the Web Content Accessibility Guidelines
            (WCAG 2.1 AA). If something isn’t working for you or could work better, please email us at{' '}
            <a href={`mailto:${EMAIL}?subject=Trouble%20using%20the%20website`}>{EMAIL}</a> or call{' '}
            <a href="tel:+16502413911" style={{whiteSpace: 'nowrap'}}>
              (650) 241-3911
            </a>.
          </p>
        </div>
      </article>
    </main>
  )
}
