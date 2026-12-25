'use client'

import React from 'react';
import type { Footer as FooterType } from '@/sanity/types';
import styles from './Footer.module.scss';
import Grid from './Grid';
import GridItem from './GridItem';
import Headline from './atoms/Headline';
import Link from 'next/link';
import { LinkAtom } from './atoms/Link';
import { ReferenceType } from './atoms/Link';
import SanityNextImage from './SanityNextImage';
import { SocialIcon } from 'react-social-icons';
import ButtonComponent from './atoms/ButtonComponent';
import { useState } from 'react';
import ActionNetworkModal from './blocks/ActionNetworkModal/ActionNetworkModal';
import { isDonateCta, trackDonateClick } from '@/lib/analytics';
import { OPEN_CONSENT_EVENT } from '@/lib/ga';
import { opensInNewTab } from '@/utils/internalOrExternalLink';
import CharityBadge, { type CharityBadgeData } from './CharityBadge/CharityBadge';
import CandidSeal, { type CandidSealData } from './CandidSeal/CandidSeal';

type FooterProps = {
  // The footer query adds the badges from Site Settings.
  footerData: FooterType & {
    charityBadge?: CharityBadgeData | null;
    candidSeal?: CandidSealData | null;
  };
};

const Footer = ({ footerData }: FooterProps) => {
  const [isActionNetworkModalOpen, setIsActionNetworkModalOpen] = useState(false);
  const yearString = new Date().getFullYear().toString();

  if (Array.isArray(footerData)) {
    return null;
  }

  return (
    <footer className={styles.footer}>
      <div className={styles.container}>
        <Grid>
          <GridItem desktopSpan={3} mobileSpan={6}>
            <div className={styles.organizationColumn}>
              {footerData.primaryLogo && (
                <div className={styles.logoWrapper}>
                  <SanityNextImage image={footerData.primaryLogo} sizes="196" />
                </div>
              )}
              {footerData.organizationInfo && (
                <div className={styles.textBlock}>
                  <address className={styles.addressBlock}>
                    <div className={styles.addressLines}>
                      {footerData.organizationInfo.address
                        ?.split('\n')
                        .map((line, idx) => (
                          <p key={`address-${idx}`}>{line}</p>
                        ))}
                    </div>

                    <div className={styles.contactLines}>
                      {footerData.organizationInfo.contact
                        ?.split('\n')
                        .map((line, idx) => {
                          if (line.includes('@')) {
                            return (
                              // Small tablets show the second copy, which
                              // may break after the @ to stay in its column.
                              // Every other width shows the first, unchanged.
                              <a key={`email-${idx}`} href={`mailto:${line}`}>
                                <span className={styles.emailWhole}>{line}</span>
                                <span className={styles.emailSplit}>
                                  {line.slice(0, line.indexOf('@') + 1)}
                                  <wbr />
                                  {line.slice(line.indexOf('@') + 1)}
                                </span>
                              </a>
                            );
                          } else {
                            return (
                              <a
                                key={`phone-${idx}`}
                                href={`tel:${line.replace(/\D/g, '')}`}
                              >
                                {line}
                              </a>
                            );
                          }
                        })}
                    </div>
                  </address>
                  {footerData.organizationInfo.note?.text && (
                    <p className={styles.note}>
                      {footerData.organizationInfo.note.linkText &&
                      footerData.organizationInfo.note.linkUrl ? (
                        <a
                          href={footerData.organizationInfo.note.linkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.noteLink}
                          aria-label={`${footerData.organizationInfo.note.linkText} (opens in a new tab)`}
                        >
                          {footerData.organizationInfo.note.linkText}
                        </a>
                      ) : (
                        footerData.organizationInfo.note.linkText
                      )}{' '}
                      {footerData.organizationInfo.note.text}
                    </p>
                  )}
                </div>
              )}
            </div>
          </GridItem>
          {footerData.columnCategories?.map((category) => (
            <GridItem key={category._key} desktopSpan={3} mobileSpan={6}>
              <div className={styles['column']}>
                <Headline
                  text={category.title || ''}
                  className={styles['category-title']}
                  tag="h3"
                />
                {category.links?.map((link: any) => {
                  // New-tab links get ↗, except the Donate call to action.
                  const showArrow =
                    opensInNewTab(link) && !isDonateCta(link);
                  return (
                    <LinkAtom
                      key={link._key}
                      isExternalLink={link.isExternalLink}
                      url={link.url}
                      target={link.target}
                      reference={link.reference as ReferenceType}
                      className={styles['footer-link']}
                      ariaLabel={
                        showArrow
                          ? `${link.title} (opens in a new tab)`
                          : link.title || 'Untitled'
                      }
                      title={link.title}
                      onClick={() => {
                        if (isDonateCta(link)) trackDonateClick('footer');
                      }}
                    >
                      {showArrow ? (
                        <>
                          {link.title} <span aria-hidden="true">↗</span>
                        </>
                      ) : undefined}
                    </LinkAtom>
                  );
                })}
              </div>
            </GridItem>
          ))}
          {footerData.socialLinks && footerData.socialLinks.length > 0 && (
            <GridItem desktopSpan={3} mobileSpan={6}>
              <div className={styles.column}>
                <h3 className={styles['category-title']}>Connect with us</h3>
                <div className={styles['footer-social-container']}>
                  {footerData.socialLinks.map((social) => (
                    <div
                      className={styles['social-icon-wrapper']}
                      key={social._key}
                    >
                      <SocialIcon
                        url={social.url}
                        bgColor="transparent"
                        fgColor="#fff"
                        style={{ height: 40, width: 40 }}
                        target="_blank"
                        rel="noopener noreferrer"
                      />
                    </div>
                  ))}
                </div>

                <div className={styles['footer-newsletter-container']}>
                  {footerData.newsletterButton && (
                    <ButtonComponent
                      variant="secondary"
                      onClick={() => setIsActionNetworkModalOpen(true)}
                      className={styles.newsletterButton}
                    >
                      Sign up for our Newsletter
                    </ButtonComponent>
                  )}
                </div>

              </div>
            </GridItem>
          )}
          <GridItem desktopSpan={12} mobileSpan={6}>
            <div className={styles.footerBottomRow}>
              <div className={styles.trust}>
                <div className={styles.badges}>
                  <CharityBadge
                    badge={footerData.charityBadge}
                    className={styles.badge}
                    sizes="80px"
                  />
                  <CandidSeal seal={footerData.candidSeal} className={styles.badge} />
                </div>
                {footerData.organizationInfo && (
                  <p className={styles.ein}>
                    {footerData.organizationInfo.nonProfitDisclaimer}
                  </p>
                )}
              </div>
              <div className={styles.legal}>
                <p className={styles.copyright}>
                  © {yearString} mBOLDen Change. All rights reserved.
                </p>
                {footerData.legalLinks?.map((link) => (
                  <LinkAtom
                    key={link._key}
                    isExternalLink={link.isExternalLink}
                    url={link.url}
                    target={link.target}
                    anchor={link.anchor}
                    reference={link.reference as unknown as ReferenceType}
                    className={styles.legalLink}
                    title={link.title}
                  />
                ))}
                {/* One page for all three mBOLDen sites (app/accessibility). */}
                <Link href="/accessibility" className={styles.legalLink}>
                  Accessibility
                </Link>
                {/* Reopens the Google Analytics consent bar, for any visitor. */}
                <button
                  type="button"
                  className={`${styles.legalLink} ${styles.legalButton}`}
                  onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))}
                >
                  Cookie choices
                </button>
              </div>
            </div>
          </GridItem>
        </Grid>
      </div>
      <ActionNetworkModal
        isOpen={isActionNetworkModalOpen}
        onClose={() => setIsActionNetworkModalOpen(false)}
        location="footer"
      />
    </footer>
  );
};

export default Footer;
