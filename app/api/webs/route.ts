import type { NextRequest } from 'next/server'
import { getCaller } from '@/lib/api-authorization'
import { rateLimit, tooManyRequests } from '@/lib/rate-limit'
import { sanitizeRichText } from '@/lib/sanitize-rich-text'
import { Prisma } from '@prisma-client'
import * as Sentry from '@sentry/nextjs'
import nudgeNewWebTask from '@trigger/nudge-new-web'
import prisma from '@prisma-rw'
import { getSessionSafe } from '@auth'
import { PROTOCOL, REMOTE_HOSTNAME } from '@helpers/config'
import { sendEmail } from '@helpers/email'
import { FEATURES } from '@helpers/features'
import { stringToBoolean } from '@helpers/utils'
import { syncWebMaintainersSegment } from '@helpers/webMaintainersSegment'
import WebCreatedAdminEmail from '@components/emails/WebCreatedAdminEmail'
import WebCreatedEmail from '@components/emails/WebCreatedEmail'

const defaultCategories = [
  {
    label: 'Environment',
    color: '7ed957',
    icon: 'Leaf',
  },
  {
    label: 'Community',
    color: 'ff66c4',
    icon: 'City',
  },
  {
    label: 'Social justice',
    color: 'ff5757',
    icon: 'BalanceScale',
  },
  {
    label: 'Food',
    color: 'a4791b',
    icon: 'Carrot',
  },
  {
    label: 'Health',
    color: 'd195e9',
    icon: 'HandHoldingHeart',
  },
  {
    label: 'Education',
    color: 'c9e265',
    icon: 'Education',
  },
  {
    label: 'Human rights',
    color: 'a2b342',
    icon: 'FistRaised',
  },
]

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const withAdminInfoParam = searchParams.get('withAdminInfo')
    const onlyPublishedParam = searchParams.get('published')
    const withAdminInfo = withAdminInfoParam
      ? stringToBoolean(withAdminInfoParam)
      : false
    const onlyPublished = onlyPublishedParam
      ? stringToBoolean(onlyPublishedParam)
      : false

    const isAdmin =
      withAdminInfo && (await getCaller(request))?.role === 'admin'

    const include = {
      // Ids only: the rest would name listings that are still pending.
      listings: { select: { id: true, webId: true, updatedAt: true } },
      features: true,
      webAccess: isAdmin,
    } satisfies Prisma.WebInclude

    const webs = await prisma.web.findMany({
      where: {
        deletedAt: null,
        ...(onlyPublished
          ? {
              published: true,
            }
          : {}),
      },
      include,
      omit: { contactEmail: true },
    })

    return Response.json({ data: webs })
  } catch (e) {
    console.error(`[RW] Unable to fetch webs - ${e}`)
    Sentry.captureException(e)
    return Response.json(
      {
        error: "We couldn't load Webs right now. Please try again in a moment.",
      },
      {
        status: 500,
      },
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionSafe(request.headers)
    if (!session?.user) {
      return Response.json(
        {
          error: `You don't have enough permissions to perform this action.`,
        },
        {
          status: 403,
        },
      )
    }

    if (session.user.role !== 'admin') {
      // Counts attempts, so it leaves room to retry when a link is taken
      const limit = await rateLimit(
        'web-creation',
        `user:${session.user.id}`,
        10,
        24 * 60 * 60,
      )
      if (!limit.ok) {
        return tooManyRequests(
          limit,
          'You have tried to create several webs today. Please try again tomorrow.',
        )
      }
    }

    const { title, slug, description, contactEmail, location } =
      await request.json()

    const web = await prisma.web.create({
      data: {
        title,
        slug,
        description: sanitizeRichText(description),
        contactEmail,
        published: false,
        categories: {
          create: defaultCategories,
        },
        features: {
          create: {
            feature: FEATURES.showMap,
            enabled: true,
          },
        },
        webAccess: {
          create: {
            email: session.user.email,
            role: 'OWNER',
          },
        },
        ...(location
          ? {
              location: {
                create: {
                  latitude: location.latitude,
                  longitude: location.longitude,
                  description: location.description,
                },
              },
            }
          : {}),
      },
    })

    await syncWebMaintainersSegment([session.user.email])

    const webCreatedEmailComponent = WebCreatedEmail({
      webTitle: `${web.title}`,
      url: `${PROTOCOL}://${REMOTE_HOSTNAME}/admin`,
    })

    const webCreatedAdminEmailComponent = WebCreatedAdminEmail({
      webTitle: `${web.title}`,
      email: `${session?.user.email}`,
      slug: web.slug,
    })

    await sendEmail({
      to: session?.user.email,
      subject: `Thank you for creating ${web.title} Resilience Web 🎉`,
      email: webCreatedEmailComponent,
    })

    const adminEmail = REMOTE_HOSTNAME.includes('localhost')
      ? process.env.RW_LOCAL_ADMIN_EMAIL
      : 'info@resilienceweb.org.uk'
    if (adminEmail) {
      await sendEmail({
        to: adminEmail,
        subject: `New web created 🎉: ${web.title}`,
        email: webCreatedAdminEmailComponent,
      })
    }

    try {
      const handle = await nudgeNewWebTask.trigger({
        email: session?.user.email,
        webId: web.id,
      })
      console.log('[RW]Task is running with handle', handle.id)
    } catch (e) {
      console.error(`[RW] Unable to schedule the new web nudge - ${e}`)
      Sentry.captureException(e)
    }

    return Response.json({
      web,
    })
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return Response.json(
        { error: 'A web with the same title or link already exists.' },
        {
          status: 409,
        },
      )
    } else {
      console.error(`[RW] Unable to create web - ${error}`)
      Sentry.captureException(error)
      return Response.json(
        {
          error:
            "We couldn't create your Web right now. Please try again in a moment.",
        },
        {
          status: 500,
        },
      )
    }
  }
}
