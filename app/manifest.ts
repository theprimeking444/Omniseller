import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Omniseller',
    short_name: 'Omniseller',
    description: 'A simpler online marketplace for Nigeria. Shop beauty, fashion, perfume, watches and more, then pick up at UNIPORT or CHOBA.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#F2EFE9',
    theme_color: '#BE5210',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
