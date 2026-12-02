import type { Metadata } from 'next';
import SiteAnalytics from '@/components/SiteAnalytics';
import GoogleAnalytics from '@/components/GoogleAnalytics';
import GatewayEmailClicks from '@/components/GatewayEmailClicks';
import FunderContactClicks from '@/components/FunderContactClicks';
import ConsentBanner from '@/components/ConsentBanner/ConsentBanner';
import SimulatorLinks from '@/components/v2/simulator/SimulatorLinks';
import './globals.css';
import './design-tokens.scss';
import { Archivo_Narrow, Roboto } from 'next/font/google';
import { Footer as FooterType } from '@/sanity/types';
import { getFooter } from '@/lib/getFooter';
import Footer from '@/components/Footer';
import { Header as HeaderType } from '@/sanity/types';
import { getHeader } from '@/lib/getHeader';
import Header from '@/components/Header';
import { PopUpModal as PopUpModalType } from '@/sanity/types';
import { getPopUpModal } from '@/lib/getPopUpModal';
import PopUpModal from '@/components/PopUpModal';
import JsonLd from '@/components/JsonLd';
import {
  buildOrganizationJsonLd,
  SITE_DESCRIPTION,
} from '@/lib/organizationJsonLd';
import {guardWebSite, pickGuardedSchemas} from '@/lib/jsonld';
import { openGraphFor, twitterFor } from '@/lib/siteMetadata';


const archivoNarrow = Archivo_Narrow({
  subsets: ['latin'],
  weight: ['700'],
  variable: '--font-headline',
  display: 'swap',
});

const roboto = Roboto({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-body',
  display: 'swap',
});

export const metadata: Metadata = {
  // Pages set their own title; the template adds the site name.
  title: {
    default: 'mBOLDen Change',
    template: '%s | mBOLDen Change',
  },
  description: SITE_DESCRIPTION,
  // Stop iOS turning number strings such as the EIN into phone links; real
  // phone numbers are marked up as tel: links.
  formatDetection: { telephone: false },
  keywords: [
    'mBOLDen Change',
    'Bay Area nonprofit',
    'youth empowerment',
    'education',
    'community support',
  ],
  authors: [{ name: 'mBOLDen Change', url: 'https://www.mboldenchange.org' }],
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/favicon-32x32.png', sizes: '32x32' },
      { url: '/favicon-16x16.png', sizes: '16x16' },
    ],
    apple: '/apple-touch-icon.png',
  },
  // Card previews when the link is shared.
  openGraph: openGraphFor(),
  twitter: twitterFor(),
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const footerData = (await getFooter()) as FooterType;
  const headerData = (await getHeader()) as HeaderType;
  const popUpModalData = (await getPopUpModal()) as PopUpModalType;
  const organizationJsonLd = buildOrganizationJsonLd(footerData);
  const siteJsonLd = pickGuardedSchemas([
    guardWebSite(SITE_DESCRIPTION),
  ]);

  // Google Analytics loads on production only; a preview can opt in with ?ga_debug=1.
  const gaEnvironment =
    process.env.VERCEL_ENV === 'production'
      ? 'production'
      : process.env.VERCEL_ENV === 'preview'
        ? 'preview'
        : 'other';

  return (
    <html lang="en">
      <body className={`${roboto.variable} ${archivoNarrow.variable}`} >
        <JsonLd data={[organizationJsonLd, ...siteJsonLd]} />
        {/* First in the tab order, so keyboard users can skip the header and menu. */}
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <ConsentBanner />
        <Header headerData={headerData} />
        <div id="main-content" tabIndex={-1} className="skip-target">
          {children}
        </div>
        <PopUpModal popUpModalData={popUpModalData}/>
        <Footer footerData={footerData} />
        <SiteAnalytics />
        <GoogleAnalytics environment={gaEnvironment} />
        <GatewayEmailClicks />
        <FunderContactClicks />
        {/* Links to /simulator load it as a document, so it gets its security policy. */}
        <SimulatorLinks />
      </body>
    </html>
  );
}
