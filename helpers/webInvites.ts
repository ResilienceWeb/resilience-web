import * as Sentry from '@sentry/nextjs'
import { syncWebMaintainersSegment } from '@helpers/webMaintainersSegment'
import { convertInvitesToAccess } from '@db/webInviteRepository'

/**
 * Put someone on the team of every web they have been invited to. Call it once
 * they have proved the address is theirs.
 *
 * Failures are reported rather than thrown, so they can't stop anyone signing
 * in. The invites survive one and are tried again at the next sign-in.
 */
export async function acceptWebInvites(email: string) {
  try {
    const accepted = await convertInvitesToAccess(email)
    if (accepted > 0) await syncWebMaintainersSegment([email])
  } catch (error) {
    Sentry.captureException(error, {
      extra: { context: 'Accepting web invites' },
    })
  }
}
