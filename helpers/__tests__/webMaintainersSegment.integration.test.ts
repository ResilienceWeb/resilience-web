import { POST as invite } from '@/app/api/users/invite/route'
import { DELETE as removeFromWeb } from '@/app/api/web-access/route'
import { DELETE as deleteWeb } from '@/app/api/webs/[slug]/delete/route'
import {
  createUser,
  createUserWithWebAccess,
  createWeb,
  grantWebAccess,
} from '@/test/factories'
import { params, request } from '@/test/http'
import { signInAs } from '@/test/session'
import { WebRole } from '@prisma-client'
import { describe, expect, it, vi } from 'vitest'
import { setWebMaintainerMembership } from '@helpers/mailingList'

async function signInAsOwnerOf(webId: number) {
  const { user } = await createUserWithWebAccess(webId, WebRole.OWNER)
  signInAs({ id: user.id, email: user.email })
  return user
}

describe('the web maintainers mailing list segment', () => {
  it('takes in an existing user added to a web', async () => {
    const web = await createWeb({ slug: 'bristol' })
    await signInAsOwnerOf(web.id)
    await createUser({ email: 'new@example.com' })

    await invite(
      request('/api/users/invite', {
        method: 'POST',
        body: { email: 'new@example.com', web: web.id },
      }),
    )

    expect(setWebMaintainerMembership).toHaveBeenCalledWith(
      'new@example.com',
      true,
    )
  })

  it('lets go of someone removed from their only web', async () => {
    const web = await createWeb({ slug: 'bristol' })
    await signInAsOwnerOf(web.id)
    const { user: editor } = await createUserWithWebAccess(web.id)

    await removeFromWeb(
      request('/api/web-access', {
        method: 'DELETE',
        body: { webId: web.id, userEmail: editor.email },
      }),
    )

    expect(setWebMaintainerMembership).toHaveBeenCalledWith(editor.email, false)
  })

  it('keeps someone removed from one web while they are on another', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const otherWeb = await createWeb({ slug: 'cambridge' })
    await signInAsOwnerOf(web.id)
    const { user: editor } = await createUserWithWebAccess(web.id)
    await grantWebAccess(editor.email, otherWeb.id)

    await removeFromWeb(
      request('/api/web-access', {
        method: 'DELETE',
        body: { webId: web.id, userEmail: editor.email },
      }),
    )

    expect(setWebMaintainerMembership).toHaveBeenCalledWith(editor.email, true)
  })

  it('lets go of the team of a deleted web', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const { user: owner } = await createUserWithWebAccess(web.id, WebRole.OWNER)
    const { user: editor } = await createUserWithWebAccess(web.id)
    const admin = await createUser({ role: 'admin' })
    signInAs({ id: admin.id, email: admin.email, role: 'admin' })

    await deleteWeb(
      request('/api/webs/bristol/delete', { method: 'DELETE' }),
      params({ slug: 'bristol' }),
    )

    expect(setWebMaintainerMembership).toHaveBeenCalledWith(owner.email, false)
    expect(setWebMaintainerMembership).toHaveBeenCalledWith(editor.email, false)
  })

  it('does not fail the change when Resend is down', async () => {
    const web = await createWeb({ slug: 'bristol' })
    await signInAsOwnerOf(web.id)
    await createUser({ email: 'new@example.com' })
    vi.mocked(setWebMaintainerMembership).mockRejectedValueOnce(
      new Error('Resend down'),
    )

    const response = await invite(
      request('/api/users/invite', {
        method: 'POST',
        body: { email: 'new@example.com', web: web.id },
      }),
    )

    expect(response.status).toBe(200)
  })
})
