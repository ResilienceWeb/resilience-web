import type { MetadataRoute } from 'next'

export function siteManifest({
  name,
  shortName,
  startUrl,
}: {
  name: string
  shortName: string
  startUrl: string
}): MetadataRoute.Manifest {
  return {
    name,
    short_name: shortName,
    start_url: startUrl,
    // Not `standalone`: that hides the back button, which people need when
    // moving between listings.
    display: 'minimal-ui',
    background_color: '#fcfcfc',
    theme_color: '#09622f',
    icons: [
      { src: '/icons/app-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/app-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/icons/app-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
