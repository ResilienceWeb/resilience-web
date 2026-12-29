import type { MetadataRoute } from 'next'
import { siteManifest } from '@helpers/webManifest'

export default function manifest(): MetadataRoute.Manifest {
  return siteManifest({
    name: 'Resilience Web',
    shortName: 'Resilience Web',
    startUrl: '/',
  })
}
