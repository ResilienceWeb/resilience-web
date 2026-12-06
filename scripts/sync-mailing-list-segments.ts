/**
 * Puts the mailing list's existing contacts into the segments the app now
 * keeps them in: every subscriber in general, and those who own or edit a live
 * web in web maintainers too. The app keeps both up to date from here on; this is
 * for the contacts that were there before it did.
 *
 * Prints what it would change and stops, unless given --apply. Safe to rerun.
 *
 * Usage: node scripts/sync-mailing-list-segments.ts [--apply]
 */
import nextEnv from '@next/env'
import { PrismaPg } from '@prisma/adapter-pg'
import { Resend } from 'resend'
import { PrismaClient } from '../prisma/generated/client.ts'
import { sslFor } from '../prisma/ssl.ts'

nextEnv.loadEnvConfig(process.cwd())

const apply = process.argv.includes('--apply')

const generalId = process.env.RESEND_SEGMENT_GENERAL_ID
const webMaintainersId = process.env.RESEND_SEGMENT_WEB_MAINTAINERS_ID
if (!generalId || !webMaintainersId) {
  throw new Error(
    'Set RESEND_SEGMENT_GENERAL_ID and RESEND_SEGMENT_WEB_MAINTAINERS_ID first.',
  )
}

const resend = new Resend(process.env.RESEND_API_KEY)
const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    ssl: sslFor(process.env.DATABASE_URL),
  }),
})

// Resend allows a handful of requests a second per team.
const pause = () => new Promise((resolve) => setTimeout(resolve, 600))

async function listSubscribers() {
  const subscribers: string[] = []
  let after: string | undefined
  for (;;) {
    const { data, error } = await resend.contacts.list({ limit: 100, after })
    if (error) throw new Error(`${error.name}: ${error.message}`)
    for (const contact of data.data) {
      if (!contact.unsubscribed) subscribers.push(contact.email)
    }
    if (!data.has_more) return subscribers
    after = data.data.at(-1)?.id
    await pause()
  }
}

async function addTo(segmentId: string, email: string) {
  const { error } = await resend.contacts.segments.add({ email, segmentId })
  if (error) throw new Error(`${email}: ${error.name}: ${error.message}`)
  await pause()
}

try {
  const subscribers = await listSubscribers()
  const teamEmails = new Set(
    (
      await prisma.webAccess.findMany({
        where: { web: { deletedAt: null } },
        select: { email: true },
      })
    ).map((access) => access.email.toLowerCase()),
  )
  const webMaintainers = subscribers.filter((email) =>
    teamEmails.has(email.toLowerCase()),
  )

  console.log(`${subscribers.length} subscribers go in general.`)
  console.log(`${webMaintainers.length} of them go in web maintainers.`)

  if (apply) {
    for (const email of subscribers) await addTo(generalId, email)
    for (const email of webMaintainers) await addTo(webMaintainersId, email)
    console.log('Done.')
  } else {
    console.log('Dry run: nothing changed. Rerun with --apply to add them.')
  }
} finally {
  await prisma.$disconnect()
}
