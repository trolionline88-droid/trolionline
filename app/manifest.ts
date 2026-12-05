import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'TROLIONLINE - Toko Online Milikmu',
    short_name: 'TROLIONLINE',
    description: 'Bangun toko online sendiri dan kembangkan usaha bersama TROLIONLINE.',
    lang: 'id',
    start_url: '/',
    display: 'standalone',
    background_color: '#f8fafc',
    theme_color: '#1d4ed8',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
  };
}
