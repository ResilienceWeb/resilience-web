import type { ErrorResponse } from 'resend'
import { getResend } from './resend'

function failure(action: string, email: string, error: ErrorResponse) {
  return new Error(
    `Resend ${action} failed for ${email}: ${error.name} ${error.message}`,
  )
}

function splitName(name?: string | null) {
  const [firstName, ...rest] = (name ?? '').trim().split(/\s+/)
  return {
    firstName: firstName || undefined,
    lastName: rest.length ? rest.join(' ') : undefined,
  }
}

/**
 * Newsletters go out as Resend broadcasts, each sent to one segment. Everyone
 * on the list is in `general`; `webMaintainers` narrows it to the owners and editors
 * of live webs, kept in step with their web access by `syncWebMaintainersSegment`.
 */
export const SEGMENTS = {
  general: 'RESEND_SEGMENT_GENERAL_ID',
  webMaintainers: 'RESEND_SEGMENT_WEB_MAINTAINERS_ID',
} as const

type SegmentName = keyof typeof SEGMENTS

function segmentId(segment: SegmentName) {
  const id = process.env[SEGMENTS[segment]]
  if (!id) {
    throw new Error(`${SEGMENTS[segment]} is not set`)
  }
  return id
}

async function addToSegment(email: string, segment: SegmentName) {
  const { error } = await getResend().contacts.segments.add({
    email,
    segmentId: segmentId(segment),
  })
  if (error) {
    throw failure(`add to ${segment} segment`, email, error)
  }
}

async function removeFromSegment(email: string, segment: SegmentName) {
  const { error } = await getResend().contacts.segments.remove({
    email,
    segmentId: segmentId(segment),
  })
  if (error && error.name !== 'not_found') {
    throw failure(`remove from ${segment} segment`, email, error)
  }
}

async function findContact(email: string) {
  const { data, error } = await getResend().contacts.get({ email })

  if (error?.name === 'not_found') {
    return null
  }
  if (error) {
    throw failure('get contact', email, error)
  }

  return data
}

/**
 * Add someone to the mailing list, or resubscribe them if they're already a
 * contact. Signing up again is an explicit opt-in, so it overrides an earlier
 * unsubscribe.
 */
export async function subscribe(email: string, name?: string | null) {
  const { firstName, lastName } = splitName(name)
  const existing = await findContact(email)

  const { error } = existing
    ? await getResend().contacts.update({
        email,
        unsubscribed: false,
        ...(firstName ? { firstName, lastName: lastName ?? null } : {}),
      })
    : await getResend().contacts.create({
        email,
        unsubscribed: false,
        firstName,
        lastName,
        segments: [{ id: segmentId('general') }],
      })

  if (error) {
    throw failure(existing ? 'update contact' : 'create contact', email, error)
  }

  // Contacts from before segments existed, or added by hand in the dashboard,
  // may not be in it yet.
  if (existing) {
    await addToSegment(email, 'general')
  }
}

export async function isSubscribed(email: string) {
  const contact = await findContact(email)
  return !!contact && !contact.unsubscribed
}

/**
 * Put a subscriber in or out of the web maintainers segment. Being on a web team
 * doesn't sign anyone up: someone who isn't on the list stays off it.
 */
export async function setWebMaintainerMembership(
  email: string,
  isMember: boolean,
) {
  const contact = await findContact(email)
  if (!contact) {
    return
  }

  if (isMember && !contact.unsubscribed) {
    await addToSegment(email, 'webMaintainers')
  } else {
    await removeFromSegment(email, 'webMaintainers')
  }
}

/**
 * Remove someone from the mailing list entirely, rather than flagging them as
 * unsubscribed — opting out in their settings also means forgetting them.
 */
export async function unsubscribe(email: string) {
  if (!(await findContact(email))) {
    return
  }

  const { error } = await getResend().contacts.remove({ email })
  if (error) {
    throw failure('remove contact', email, error)
  }
}
