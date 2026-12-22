import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Omniseller — Good finds. Fair prices. One pickup.',
  description: 'A simpler online marketplace for Nigeria. Shop beauty, fashion, perfume, watches and more, then pick up at UNIPORT or CHOBA.',
  icons: { icon: '/omniseller-logo.png?v=2' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FBF9F5',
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
        <noscript><style>{`.splash,.route-loader{display:none!important}`}</style></noscript>
      </head>
      <body>{children}</body>
    </html>
  );
}
