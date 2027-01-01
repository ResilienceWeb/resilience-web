import {
  createUser,
  createUserWithWebAccess,
  createWeb,
  grantWebAccess,
} from '@/test/factories'
import { params, request } from '@/test/http'
import { signInAs } from '@/test/session'
import { WebRole } from '@prisma-client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import prisma from '@prisma-rw'
import { sendMultipleEmails } from '@helpers/email'
import { DELETE } from '../route.ts'

const deleteWeb = (query = '') =>
  DELETE(
    request(`/api/webs/food-hub/delete${query}`, { method: 'DELETE' }),
    params({ slug: 'food-hub' }),
  )

const isDeleted = async () => {
  const web = await prisma.web.findUniqueOrThrow({
    where: { slug: 'food-hub' },
  })
  return web.deletedAt !== null
}

describe('DELETE /api/webs/[slug]/delete', () => {
  beforeEach(async () => {
    vi.mocked(sendMultipleEmails).mockClear()
    const web = await createWeb({ slug: 'food-hub', title: 'Food Hub' })
    await createUserWithWebAccess(web.id, WebRole.OWNER, {
      email: 'owner@example.com',
    })
    const editor = await createUser({ email: 'editor@example.com' })
    await grantWebAccess(editor.email, web.id)
    signInAs({ id: 'admin', email: 'admin@example.com', role: 'admin' })
  })

  it('emails the whole team when the web is not a place', async () => {
    const response = await deleteWeb('?reason=not-a-place')

    expect(response.status).toBe(200)
    expect(await isDeleted()).toBe(true)
    expect(sendMultipleEmails).toHaveBeenCalledTimes(1)
    expect(sendMultipleEmails).toHaveBeenCalledWith(
      expect.objectContaining({
        toEmails: ['owner@example.com', 'editor@example.com'],
        replyTo: 'info@resilienceweb.org.uk',
      }),
    )
  })

  it('sends nothing on an ordinary delete', async () => {
    expect((await deleteWeb()).status).toBe(200)
    expect(await isDeleted()).toBe(true)
    expect(sendMultipleEmails).not.toHaveBeenCalled()
  })

  // A web deleted with its notice still set is one the daily run deleted
  it('clears the notice of a web already scheduled for deletion', async () => {
    await prisma.web.update({
      where: { slug: 'food-hub' },
      data: { deletionScheduledAt: new Date() },
    })

    expect((await deleteWeb()).status).toBe(200)

    const web = await prisma.web.findUniqueOrThrow({
      where: { slug: 'food-hub' },
    })
    expect(web.deletedAt).not.toBeNull()
    expect(web.deletionScheduledAt).toBeNull()
  })

  it('keeps the web when the email fails', async () => {
    vi.mocked(sendMultipleEmails).mockRejectedValueOnce(
      new Error('Resend down'),
    )

    expect((await deleteWeb('?reason=not-a-place')).status).toBe(500)
    expect(await isDeleted()).toBe(false)
  })

  it('rejects a web owner who is not a global admin', async () => {
    signInAs({ id: 'owner', email: 'owner@example.com' })

    expect((await deleteWeb('?reason=not-a-place')).status).toBe(403)
    expect(await isDeleted()).toBe(false)
    expect(sendMultipleEmails).not.toHaveBeenCalled()
  })
})
