import type { NextConfig } from 'next';

// Sent with every response.
const SITE_HEADERS = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
];

/**
 * Content-Security-Policy for /simulator only. No other route has one yet: the
 * rest of the site embeds Sanity, Mux, YouTube, Zeffy and Jotform and needs its
 * own review.
 *
 * The page stays statically rendered, so the policy cannot use a per-request
 * nonce. Next.js starts the page with inline scripts and the page uses inline
 * styles, so script-src and style-src keep 'unsafe-inline'. What the policy
 * does: it limits where scripts, styles, fonts, images, frames and network
 * requests may come from or go to, blocks plugins, <base> hijacking, form
 * posts to other sites and framing by other sites. What it does not do: stop
 * an inline script, if one were ever injected into the page.
 *
 * The Download Summary window is opened by the page (about:blank), so it
 * inherits this policy; its inline styles are why style-src needs
 * 'unsafe-inline' there too.
 *
 * When the site header or footer starts loading something from a new host
 * (for example a new badge image), add the host here.
 */
function simulatorCsp(): string {
  const dev = process.env.NODE_ENV !== 'production';
  // Vercel's preview toolbar (comments) loads on preview deployments only.
  const preview = process.env.VERCEL_ENV === 'preview';
  // Google Analytics 4. analytics.google.com is listed with and without a
  // subdomain: the tag reports to the bare host for visitors who accept in
  // consent regions.
  const google =
    'https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com https://*.googletagmanager.com';
  // Google's ad measurement, which the same tag reports to when a visitor
  // finishes a simulation ("whether our ads work" in the consent text).
  const googleAds =
    'https://*.g.doubleclick.net https://www.google.com https://pagead2.googlesyndication.com https://www.googleadservices.com';
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': [
      "'self'",
      "'unsafe-inline'",
      'https://*.googletagmanager.com',
      ...(dev ? ["'unsafe-eval'", 'https://va.vercel-scripts.com'] : []),
      ...(preview ? ['https://vercel.live'] : []),
    ],
    'style-src': ["'self'", "'unsafe-inline'", ...(preview ? ['https://vercel.live'] : [])],
    'font-src': ["'self'", 'data:', ...(preview ? ['https://vercel.live', 'https://assets.vercel.com'] : [])],
    'img-src': [
      "'self'",
      'data:',
      'blob:',
      'https://cdn.sanity.io',
      // Candid's Seal of Transparency in the footer (each address redirects to the next).
      'https://widgets.guidestar.org',
      'https://widgets.candid.org',
      'https://cdn.candid.org',
      google,
      googleAds,
      ...(preview ? ['https://vercel.live', 'https://vercel.com'] : []),
    ],
    'connect-src': [
      "'self'",
      google,
      googleAds,
      ...(dev ? ['ws:'] : []),
      ...(preview ? ['https://vercel.live', 'wss://ws-us3.pusher.com'] : []),
    ],
    'frame-src': ["'self'", ...(preview ? ['https://vercel.live'] : [])],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'self'"],
  };
  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(' ')}`)
    .join('; ');
}

const nextConfig: NextConfig = {
  async headers() {
    return [
      { source: '/:path*', headers: SITE_HEADERS },
      { source: '/simulator', headers: [{ key: 'Content-Security-Policy', value: simulatorCsp() }] },
    ];
  },
  /* config options here */
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'cdn.sanity.io',
        pathname: '/images/**',
      },
      // Substack cover photos for the Point of View block (see lib/substack.ts).
      {
        protocol: 'https',
        hostname: 'substack-post-media.s3.amazonaws.com',
        pathname: '/public/images/**',
      },
      {
        protocol: 'https',
        hostname: 'substackcdn.com',
        pathname: '/image/**',
      },
      {
        protocol: 'https',
        hostname: 'bucketeer-e05bbc84-baa3-437e-9518-adb32be77984.s3.amazonaws.com',
        pathname: '/public/images/**',
      },
      // YouTube thumbnails for Resource Library videos, served from our own
      // image optimizer so visitors don't load anything from YouTube.
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',
        pathname: '/vi/**',
      },
    ],
  },
  // Old page addresses still linked from emails and funder decks.
  // Permanent 301s, so search engines drop the old addresses (statusCode,
  // since `permanent: true` would send a 308).
  async redirects() {
    return [
      { source: '/our-work', destination: '/what-were-tackling', statusCode: 301 },
      { source: '/fueling-bold-change', destination: '/what-were-tackling', statusCode: 301 },
      { source: '/ideas-in-action', destination: 'https://www.mboldenaction.org', statusCode: 301 },
      // The old case study and report now live in Ready to Grow.
      {
        source: '/case-study/my-new-red-shoes-youth-cash-transfer-program',
        destination: '/ready-to-grow/youth-cash-transfer',
        statusCode: 301,
      },
      {
        source: '/report/uplifting-immigrant-survivors-project-empower-report',
        destination: '/ready-to-grow/project-empower',
        statusCode: 301,
      },
    ];
  },
};

export default nextConfig;
