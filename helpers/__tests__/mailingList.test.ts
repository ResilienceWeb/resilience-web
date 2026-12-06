import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  isSubscribed,
  setWebMaintainerMembership,
  subscribe,
  unsubscribe,
} from '../mailingList'

/** A stand-in for Resend's contact list, answering in the SDK's `{ data, error }` shape. */
const contacts = new Map<
  string,
  { unsubscribed: boolean; first_name?: string; last_name?: string }
>()
/** Segment id → the addresses in it. */
const segments = new Map<string, Set<string>>()
const inSegment = (segmentId: string, email: string) =>
  segments.get(segmentId)?.has(email) ?? false

process.env.RESEND_SEGMENT_GENERAL_ID = 'general'
process.env.RESEND_SEGMENT_WEB_MAINTAINERS_ID = 'web-maintainers'
const notFound = {
  data: null,
  error: { name: 'not_found', message: 'Contact not found', statusCode: 404 },
}
let failWith: { name: string; message: string } | null = null

const ok = <T>(data: T) => Promise.resolve({ data, error: null })

const fakeContacts = {
  get: vi.fn(({ email }) =>
    contacts.has(email)
      ? ok({ email, ...contacts.get(email) })
      : Promise.resolve(notFound),
  ),
  create: vi.fn(
    ({ email, unsubscribed, firstName, lastName, segments: ids }) => {
      if (failWith) return Promise.resolve({ data: null, error: failWith })
      contacts.set(email, {
        unsubscribed,
        first_name: firstName,
        last_name: lastName,
      })
      for (const { id } of ids ?? []) fakeSegments.add({ email, segmentId: id })
      return ok({ id: email })
    },
  ),
  update: vi.fn(({ email, unsubscribed, firstName, lastName }) => {
    contacts.set(email, {
      ...contacts.get(email),
      unsubscribed,
      ...(firstName ? { first_name: firstName, last_name: lastName } : {}),
    })
    return ok({ id: email })
  }),
  remove: vi.fn(({ email }) => {
    contacts.delete(email)
    for (const members of segments.values()) members.delete(email)
    return ok({ id: email })
  }),
}

const fakeSegments = {
  add: vi.fn(({ email, segmentId }) => {
    if (!contacts.has(email)) return Promise.resolve(notFound)
    segments.set(segmentId, (segments.get(segmentId) ?? new Set()).add(email))
    return ok({ id: segmentId })
  }),
  remove: vi.fn(({ email, segmentId }) => {
    if (!inSegment(segmentId, email)) return Promise.resolve(notFound)
    segments.get(segmentId)?.delete(email)
    return ok({ id: segmentId, deleted: true })
  }),
}

vi.mock('../resend', () => ({
  getResend: () => ({
    contacts: Object.assign(fakeContacts, { segments: fakeSegments }),
  }),
}))

beforeEach(() => {
  contacts.clear()
  segments.clear()
  failWith = null
  vi.clearAllMocks()
})

describe('the mailing list', () => {
  it('adds a new address', async () => {
    await subscribe('reader@example.org')

    expect(await isSubscribed('reader@example.org')).toBe(true)
  })

  it('splits a full name into first and last', async () => {
    await subscribe('ada@example.org', 'Ada King Lovelace')

    expect(contacts.get('ada@example.org')).toMatchObject({
      first_name: 'Ada',
      last_name: 'King Lovelace',
    })
  })

  it('resubscribes someone who had unsubscribed', async () => {
    contacts.set('back@example.org', { unsubscribed: true })

    await subscribe('back@example.org')

    expect(fakeContacts.create).not.toHaveBeenCalled()
    expect(await isSubscribed('back@example.org')).toBe(true)
  })

  it('does not report someone who unsubscribed by email as subscribed', async () => {
    contacts.set('gone@example.org', { unsubscribed: true })

    expect(await isSubscribed('gone@example.org')).toBe(false)
  })

  it('forgets someone who opts out', async () => {
    await subscribe('reader@example.org')

    await unsubscribe('reader@example.org')

    expect(contacts.has('reader@example.org')).toBe(false)
  })

  it('does nothing when someone not on the list opts out', async () => {
    await unsubscribe('stranger@example.org')

    expect(fakeContacts.remove).not.toHaveBeenCalled()
  })

  it('puts a new address in the general segment', async () => {
    await subscribe('reader@example.org')

    expect(inSegment('general', 'reader@example.org')).toBe(true)
  })

  it('puts an existing contact who signs up again in the general segment', async () => {
    contacts.set('old@example.org', { unsubscribed: false })

    await subscribe('old@example.org')

    expect(inSegment('general', 'old@example.org')).toBe(true)
  })

  it('adds a subscriber on a web team to the web maintainers segment', async () => {
    await subscribe('owner@example.org')

    await setWebMaintainerMembership('owner@example.org', true)

    expect(inSegment('web-maintainers', 'owner@example.org')).toBe(true)
  })

  it('takes someone who leaves every web team out of the segment', async () => {
    await subscribe('owner@example.org')
    await setWebMaintainerMembership('owner@example.org', true)

    await setWebMaintainerMembership('owner@example.org', false)

    expect(inSegment('web-maintainers', 'owner@example.org')).toBe(false)
    expect(await isSubscribed('owner@example.org')).toBe(true)
  })

  it('does not sign up a web team member who is not on the list', async () => {
    await setWebMaintainerMembership('editor@example.org', true)

    expect(contacts.has('editor@example.org')).toBe(false)
    expect(inSegment('web-maintainers', 'editor@example.org')).toBe(false)
  })

  it('keeps someone who unsubscribed by email out of the web maintainers segment', async () => {
    contacts.set('gone@example.org', { unsubscribed: true })

    await setWebMaintainerMembership('gone@example.org', true)

    expect(inSegment('web-maintainers', 'gone@example.org')).toBe(false)
  })

  it('throws when Resend refuses, rather than failing silently', async () => {
    failWith = {
      name: 'restricted_api_key',
      message: 'This API key is restricted to only send emails',
    }

    await expect(subscribe('reader@example.org')).rejects.toThrow(
      /restricted_api_key/,
    )
  })
})
