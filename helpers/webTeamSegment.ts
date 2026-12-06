import * as Sentry from '@sentry/nextjs'
import prisma from '@prisma-rw'
import { setWebTeamMembership } from '@helpers/mailingList'

/**
 * Bring each address's place in the mailing list's web teams segment in line
 * with whether it still owns or edits a live web. Call it after anything that
 * changes that, with every address it may have changed for.
 *
 * The change that prompted it has already happened, so failures are reported
 * rather than thrown.
 */
export async function syncWebTeamSegment(emails: string[]) {
  for (const email of new Set(emails)) {
    try {
      const access = await prisma.webAccess.findFirst({
        where: { email, web: { deletedAt: null } },
        select: { webId: true },
      })
      await setWebTeamMembership(email, Boolean(access))
    } catch (error) {
      Sentry.captureException(error, {
        extra: { context: 'Syncing the web teams mailing list segment' },
      })
    }
  }
}
