import type { Metadata, Viewport } from 'next';
import './globals.css';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://omniseller.up.railway.app').replace(/\/$/, '');
const SITE_DESCRIPTION = 'A simpler online marketplace for Nigeria. Shop beauty, fashion, perfume, watches and more, then pick up at UNIPORT or CHOBA.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: 'Omniseller',
  title: 'Omniseller — Good finds. Fair prices. One pickup.',
  description: SITE_DESCRIPTION,
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '16x16 32x32 48x48', type: 'image/x-icon' },
      { url: '/icon-48.png', sizes: '48x48', type: 'image/png' },
      { url: '/icon-96.png', sizes: '96x96', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    title: 'Omniseller',
    statusBarStyle: 'default',
  },
  openGraph: {
    type: 'website',
    url: SITE_URL,
    siteName: 'Omniseller',
    title: 'Omniseller — Good finds. Fair prices. One pickup.',
    description: SITE_DESCRIPTION,
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Omniseller' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Omniseller — Good finds. Fair prices. One pickup.',
    description: SITE_DESCRIPTION,
    images: ['/og-image.png'],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FBF9F5',
};

const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'OnlineStore',
  name: 'Omniseller',
  url: SITE_URL,
  logo: `${SITE_URL}/icon-512.png`,
  image: `${SITE_URL}/og-image.png`,
  description: SITE_DESCRIPTION,
  areaServed: 'Nigeria',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Instrument+Sans:wght@400;500;600;700&family=Space+Mono:wght@700&family=Fraunces:wght@600;700&display=swap"
          rel="stylesheet"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        <noscript><style>{`.splash,.route-loader{display:none!important}`}</style></noscript>
      </head>
      <body>{children}</body>
    </html>
  );
}
