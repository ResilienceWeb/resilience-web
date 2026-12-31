import type { NextRequest } from 'next/server'
import { findWebPaths, revalidatePaths } from '@/lib/revalidate-pages'
import * as Sentry from '@sentry/nextjs'
import { getSessionSafe } from '@auth'
import { PROTOCOL, REMOTE_HOSTNAME } from '@helpers/config'
import { sendMultipleEmails } from '@helpers/email'
import { syncWebMaintainersSegment } from '@helpers/webMaintainersSegment'
import WebRemovedNotAPlaceEmail from '@components/emails/WebRemovedNotAPlaceEmail'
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

    if (request.nextUrl.searchParams.get('reason') === 'not-a-place') {
      // Before the delete, so a failed email leaves the web there to retry
      await sendMultipleEmails({
        toEmails: team.map((access) => access.email),
        subject: `Your ${web.title} web on Resilience Web`,
        email: WebRemovedNotAPlaceEmail({
          webTitle: web.title,
          websUrl: `${PROTOCOL}://${REMOTE_HOSTNAME}`,
        }),
        replyTo: 'info@resilienceweb.org.uk',
        throwOnError: true,
      })
    }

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
      {
        message:
          "We couldn't delete this web right now. Please try again in a moment.",
      },
      { status: 500 },
    )
  }
}
