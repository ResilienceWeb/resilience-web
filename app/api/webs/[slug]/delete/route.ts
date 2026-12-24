import type { NextRequest } from 'next/server'
import { findWebPaths, revalidatePaths } from '@/lib/revalidate-pages'
import * as Sentry from '@sentry/nextjs'
import { getSessionSafe } from '@auth'
import { errorMessage } from '@helpers/errorMessage'
import { syncWebMaintainersSegment } from '@helpers/webMaintainersSegment'
import { getWebAllUserAccess } from '@db/webAccessRepository'
import { softDeleteWebBySlug, getWebBySlug } from '@db/webRepository'

export async function DELETE(
  request: NextRequest,
  props: { params: Promise<{ slug: string }> },
) {
  const params = await props.params
  const session = await getSessionSafe(request.headers)

  if (session?.user.role !== 'admin') {
    return new Response('Unauthorized', {
      status: 403,
    })
  }

  try {
    const slug = params.slug

    const web = await getWebBySlug(slug)

    if (!web) {
      return Response.json({ message: 'Web not found' }, { status: 404 })
    }

    const team = await getWebAllUserAccess(web.id)
    await softDeleteWebBySlug(slug)
    await syncWebMaintainersSegment(team.map((access) => access.email))

    revalidatePaths(await findWebPaths(slug))

    return Response.json({
      message: 'Web deleted successfully',
      status: 200,
    })
  } catch (e) {
    console.error(`[RW] Unable to delete web - ${e}`)
    Sentry.captureException(e)
    return Response.json(
      { message: `Unable to delete web - ${errorMessage(e)}` },
      { status: 500 },
    )
  }
}
