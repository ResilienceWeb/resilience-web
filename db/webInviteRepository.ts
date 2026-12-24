import type { WebRole } from '@prisma-client'
import prisma from '@prisma-rw'

/** Inviting the same person again replaces the role they were offered. */
export async function saveWebInvite({
  email,
  webId,
  role,
  invitedById,
}: {
  email: string
  webId: number
  role: WebRole
  invitedById: string
}) {
  return prisma.webInvite.upsert({
    where: { email_web_invite: { email, webId } },
    create: { email, webId, role, invitedById },
    update: { role, invitedById },
  })
}

export async function getWebInvites(webId: number) {
  return prisma.webInvite.findMany({
    where: { webId },
    select: { id: true, email: true, role: true, createdAt: true },
    orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
  })
}

/** Returns false if there was no such invite. */
export async function cancelWebInvite(email: string, webId: number) {
  const { count } = await prisma.webInvite.deleteMany({
    where: { email, webId },
  })
  return count > 0
}

/**
 * Turn every invite for this address into web access, returning how many there
 * were. The address must belong to an existing user.
 */
export async function convertInvitesToAccess(email: string) {
  return prisma.$transaction(async (tx) => {
    // Deleting and reading in one statement means an invite cancelled at the
    // same moment can't also grant access.
    const invites = await tx.$queryRaw<{ webId: number; role: WebRole }[]>`
      DELETE FROM web_invites WHERE email = ${email}
      RETURNING web_id AS "webId", role::text AS role
    `
    if (invites.length === 0) return 0

    await tx.webAccess.createMany({
      data: invites.map(({ webId, role }) => ({ email, webId, role })),
      skipDuplicates: true,
    })
    return invites.length
  })
}
