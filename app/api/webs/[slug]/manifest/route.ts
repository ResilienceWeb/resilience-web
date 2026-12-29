import type { NextRequest } from 'next/server'
import { webUrl } from '@helpers/urls'
import { isSlug } from '@helpers/utils'
import { siteManifest } from '@helpers/webManifest'
import { getWebBySlug } from '@db/webRepository'

/** The web app manifest that names a web when it's saved to a home screen. */
export async function GET(
  _request: NextRequest,
  props: { params: Promise<{ slug: string }> },
) {
  const { slug } = await props.params
  const web = isSlug(slug) ? await getWebBySlug(slug) : null

  if (!web) {
    return Response.json({ error: 'Web not found' }, { status: 404 })
  }

  return Response.json(
    siteManifest({
      name: `${web.title} Resilience Web`,
      shortName: web.title,
      // Absolute because a web is also reachable at www.…/<slug>, where `/`
      // would open the main site. Browsers ignore a start URL on another
      // origin and use the current page instead.
      startUrl: `${webUrl(web.slug)}/`,
    }),
    {
      headers: {
        'Content-Type': 'application/manifest+json',
        'Cache-Control': 'public, max-age=86400',
      },
    },
  )
}
