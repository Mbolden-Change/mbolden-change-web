import type { Metadata } from 'next';
import { SITE_DESCRIPTION, SITE_ORIGIN } from './organizationJsonLd';

// Link-preview defaults. A page that sets its own description repeats these
// with its own text, since Next.js replaces openGraph and twitter whole.
const OG_IMAGE = {
  url: '/og-image.png',
  width: 1200,
  height: 630,
  alt: 'mBOLDen Change social banner',
};

export function openGraphFor({
  title = 'mBOLDen Change',
  description = SITE_DESCRIPTION,
  path = '',
  image = OG_IMAGE,
}: { title?: string; description?: string; path?: string; image?: typeof OG_IMAGE } = {}): Metadata['openGraph'] {
  return {
    title,
    description,
    url: `${SITE_ORIGIN}${path}`,
    siteName: 'mBOLDen Change',
    images: [image],
    type: 'website',
  };
}

export function twitterFor({
  title = 'mBOLDen Change',
  description = SITE_DESCRIPTION,
  image = OG_IMAGE,
}: { title?: string; description?: string; image?: typeof OG_IMAGE } = {}): Metadata['twitter'] {
  return {
    card: 'summary_large_image',
    title,
    description,
    images: [image.url],
  };
}

/** Tab title, description and link previews for a page with its own description, matching app/[slug]. */
export function shareMetadata(title: string, description: string | undefined, path: string): Metadata {
  if (!description) return { title };
  const shareTitle = `${title} | mBOLDen Change`;
  return {
    title,
    description,
    openGraph: openGraphFor({ title: shareTitle, description, path }),
    twitter: twitterFor({ title: shareTitle, description }),
  };
}
