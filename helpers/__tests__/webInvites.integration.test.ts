import { createUser, createWeb, createWebInvite } from '@/test/factories'
import { WebRole } from '@prisma-client'
import { describe, expect, it, vi } from 'vitest'
import prisma from '@prisma-rw'
import { setWebMaintainerMembership } from '@helpers/mailingList'
import {
  canUserEditWeb,
  getUserAllWebAccess,
  isUserOwnerOfWeb,
} from '@db/webAccessRepository'

// The setup file replaces `@auth`; these tests are about what the real one does
// when someone signs in.
const { auth } = await vi.importActual<typeof import('@auth')>('@auth')

const EMAIL = 'new@example.com'

async function signIn(email: string) {
  const otp = await auth.api.createVerificationOTP({
    body: { email, type: 'sign-in' },
  })
  return auth.api.signInEmailOTP({ body: { email, otp } })
}

describe('signing in with pending invites', () => {
  it('creates the account and joins every web they were invited to', async () => {
    const bristol = await createWeb({ slug: 'bristol' })
    const cambridge = await createWeb({ slug: 'cambridge' })
    await createWebInvite(EMAIL, bristol.id, WebRole.OWNER)
    await createWebInvite(EMAIL, cambridge.id, WebRole.EDITOR)

    await signIn(EMAIL)

    expect(
      await prisma.user.findUnique({ where: { email: EMAIL } }),
    ).toMatchObject({ emailVerified: true })
    expect(await isUserOwnerOfWeb(EMAIL, bristol.id)).toBe(true)
    expect(await isUserOwnerOfWeb(EMAIL, cambridge.id)).toBe(false)
    expect(await canUserEditWeb(EMAIL, cambridge.id)).toBe(true)
    expect(await prisma.webInvite.count()).toBe(0)
    expect(setWebMaintainerMembership).toHaveBeenCalledWith(EMAIL, true)
  })

  it("leaves other people's invites alone", async () => {
    const web = await createWeb()
    await createWebInvite('someone-else@example.com', web.id)

    await signIn(EMAIL)

    expect(await getUserAllWebAccess(EMAIL)).toEqual([])
    expect(await prisma.webInvite.count()).toBe(1)
  })

  it('does not accept on behalf of someone an admin is impersonating', async () => {
    const web = await createWeb()
    const user = await createUser()
    await createWebInvite(user.email, web.id)

    await auth.options.databaseHooks.session.create.after({
      userId: user.id,
      createdAt: new Date(),
      impersonatedBy: 'admin-id',
    } as never)

    expect(await prisma.webInvite.count()).toBe(1)
  })

  it('still signs them in when accepting fails, and keeps the invite', async () => {
    const web = await createWeb()
    await createWebInvite(EMAIL, web.id)
    const transaction = vi
      .spyOn(prisma, '$transaction')
      .mockRejectedValue(new Error('Database busy'))

    const { user } = await signIn(EMAIL)
    transaction.mockRestore()

    expect(user.email).toBe(EMAIL)
    expect(await prisma.webInvite.count()).toBe(1)
  })
})
