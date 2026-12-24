import {
  createUser,
  createUserWithWebAccess,
  createWeb,
  createWebInvite,
} from '@/test/factories'
import { request } from '@/test/http'
import { signInAs } from '@/test/session'
import { WebRole } from '@prisma-client'
import { describe, expect, it } from 'vitest'
import prisma from '@prisma-rw'
import { sendEmail } from '@helpers/email'
import { canUserEditWeb, isUserOwnerOfWeb } from '@db/webAccessRepository'
import { GET as getTeam } from '../../web-access/route.ts'
import { DELETE, POST } from '../invite/route.ts'

async function signInAsOwnerOf(webId: number) {
  const { user } = await createUserWithWebAccess(webId, WebRole.OWNER)
  signInAs({ id: user.id, email: user.email })
  return user
}

const invite = (webId: number, email: string, asOwner = false) =>
  POST(
    request('/api/users/invite', {
      method: 'POST',
      body: { email, web: webId, asOwner },
    }),
  )

describe('POST /api/users/invite', () => {
  it('rejects an anonymous caller and grants nothing', async () => {
    const web = await createWeb({ slug: 'bristol' })

    const response = await invite(web.id, 'intruder@example.com')

    expect(response.status).toBe(403)
    expect(await prisma.webAccess.count()).toBe(0)
    expect(await prisma.webInvite.count()).toBe(0)
  })

  it('does not let a signed-in stranger make themselves an owner', async () => {
    // The invite form is owner-only in the admin UI, so this was reachable
    // only by posting directly - and it granted OWNER on any web.
    const web = await createWeb({ slug: 'bristol' })
    const stranger = await createUser()
    signInAs({ id: stranger.id, email: stranger.email })

    const response = await invite(web.id, stranger.email, true)

    expect(response.status).toBe(403)
    expect(await prisma.webAccess.count()).toBe(0)
    expect(await prisma.webInvite.count()).toBe(0)
  })

  it('does not let an editor of the web invite anyone', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    const response = await invite(web.id, 'new@example.com')

    expect(response.status).toBe(403)
    expect(await prisma.webInvite.count()).toBe(0)
  })

  it('does not let an owner of a different web invite', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const otherWeb = await createWeb({ slug: 'cambridge' })
    const { user } = await createUserWithWebAccess(otherWeb.id, WebRole.OWNER)
    signInAs({ id: user.id, email: user.email })

    const response = await invite(web.id, 'new@example.com')

    expect(response.status).toBe(403)
    expect(await prisma.webInvite.count()).toBe(0)
  })

  it('lets an owner invite an editor without creating an account for them', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const owner = await signInAsOwnerOf(web.id)

    const response = await invite(web.id, ' New@Example.com ')

    expect(response.status).toBe(200)
    expect(await prisma.webInvite.findMany()).toMatchObject([
      {
        email: 'new@example.com',
        webId: web.id,
        role: WebRole.EDITOR,
        invitedById: owner.id,
      },
    ])
    expect(
      await prisma.user.findUnique({ where: { email: 'new@example.com' } }),
    ).toBeNull()
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'new@example.com' }),
    )
  })

  it('gives someone who already has an account access straight away', async () => {
    const web = await createWeb({ slug: 'bristol' })
    await signInAsOwnerOf(web.id)
    const existing = await createUser()

    const response = await invite(web.id, existing.email)

    expect(response.status).toBe(200)
    expect(await canUserEditWeb(existing.email, web.id)).toBe(true)
    expect(await prisma.webInvite.count()).toBe(0)
  })

  it('sends the invite again, with the latest role, when repeated', async () => {
    const web = await createWeb({ slug: 'bristol' })
    await signInAsOwnerOf(web.id)
    await invite(web.id, 'new@example.com')

    const response = await invite(web.id, 'new@example.com', true)

    expect(response.status).toBe(200)
    expect(await prisma.webInvite.findMany()).toMatchObject([
      { email: 'new@example.com', role: WebRole.OWNER },
    ])
  })

  it('says so when the person is already on the team', async () => {
    const web = await createWeb({ slug: 'bristol' })
    await signInAsOwnerOf(web.id)
    const { user: editor } = await createUserWithWebAccess(web.id)

    const response = await invite(web.id, editor.email, true)

    expect(response.status).toBe(409)
    expect(await isUserOwnerOfWeb(editor.email, web.id)).toBe(false)
  })

  it('lets a global admin invite an owner to any web', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const admin = await createUser({ role: 'admin' })
    signInAs({ id: admin.id, email: admin.email, role: 'admin' })

    const response = await invite(web.id, 'new@example.com', true)

    expect(response.status).toBe(200)
    expect(await prisma.webInvite.findMany()).toMatchObject([
      { email: 'new@example.com', role: WebRole.OWNER },
    ])
  })

  it('404s for a soft-deleted web', async () => {
    const web = await createWeb({ slug: 'bristol', deletedAt: new Date() })
    const admin = await createUser({ role: 'admin' })
    signInAs({ id: admin.id, email: admin.email, role: 'admin' })

    const response = await invite(web.id, 'new@example.com')

    expect(response.status).toBe(404)
    expect(await prisma.webAccess.count()).toBe(0)
    expect(await prisma.webInvite.count()).toBe(0)
  })
})

describe('DELETE /api/users/invite', () => {
  const cancel = (webId: number, email: string) =>
    DELETE(
      request('/api/users/invite', {
        method: 'DELETE',
        body: { email, webId },
      }),
    )

  it('lets an owner cancel an invite to their web only', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const otherWeb = await createWeb({ slug: 'cambridge' })
    await createWebInvite('new@example.com', web.id)
    await createWebInvite('new@example.com', otherWeb.id)
    await signInAsOwnerOf(web.id)

    expect((await cancel(web.id, 'new@example.com')).status).toBe(200)
    expect((await cancel(otherWeb.id, 'new@example.com')).status).toBe(403)

    expect(await prisma.webInvite.findMany()).toMatchObject([
      { webId: otherWeb.id },
    ])
  })

  it('does not let an editor cancel an invite', async () => {
    const web = await createWeb({ slug: 'bristol' })
    await createWebInvite('new@example.com', web.id)
    const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    expect((await cancel(web.id, 'new@example.com')).status).toBe(403)
    expect(await prisma.webInvite.count()).toBe(1)
  })

  it('404s when the invite is no longer there', async () => {
    const web = await createWeb({ slug: 'bristol' })
    await signInAsOwnerOf(web.id)

    expect((await cancel(web.id, 'new@example.com')).status).toBe(404)
  })
})

describe('GET /api/web-access?web=', () => {
  it("shows pending invites to the web's team and nobody else", async () => {
    const web = await createWeb({ slug: 'bristol' })
    await createWebInvite('new@example.com', web.id)

    await signInAsOwnerOf(web.id)
    const response = await getTeam(request('/api/web-access?web=bristol'))
    expect((await response.json()).invites).toMatchObject([
      { email: 'new@example.com', role: WebRole.EDITOR },
    ])

    const stranger = await createUser()
    signInAs({ id: stranger.id, email: stranger.email })
    const refused = await getTeam(request('/api/web-access?web=bristol'))
    expect(refused.status).toBe(403)
    expect(await refused.text()).not.toContain('new@example.com')
  })
})
