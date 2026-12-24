import { GET as getTeam } from '@/app/api/web-access/route'
import {
  createUser,
  createUserWithWebAccess,
  createWeb,
} from '@/test/factories'
import { params, request } from '@/test/http'
import { signInAs } from '@/test/session'
import { WebRole } from '@prisma-client'
import { beforeEach, describe, expect, it } from 'vitest'
import { GET as getWeb } from '../[slug]/route.ts'
import { GET as getWebs } from '../route.ts'

const OWNER_EMAIL = 'owner@example.com'

const fetchWeb = (query = '') =>
  getWeb(request(`/api/webs/bristol${query}`), params({ slug: 'bristol' }))
const fetchWebs = (query = '') => getWebs(request(`/api/webs${query}`))
const fetchTeam = () => getTeam(request('/api/web-access?web=bristol'))

async function signInAsNew(role?: string) {
  const user = await createUser(role ? { role } : {})
  signInAs({ id: user.id, email: user.email, role })
}

describe("who can see a web's team", () => {
  let webId: number

  beforeEach(async () => {
    webId = (await createWeb({ slug: 'bristol' })).id
    await createUserWithWebAccess(webId, WebRole.OWNER, { email: OWNER_EMAIL })
  })

  it.each(['', '?withAdminInfo=true'])(
    'keeps it from anonymous visitors (query: "%s")',
    async (query) => {
      for (const response of [await fetchWeb(query), await fetchWebs(query)]) {
        expect(response.status).toBe(200)
        expect(await response.text()).not.toContain(OWNER_EMAIL)
      }
    },
  )

  it('keeps it from signed-in users who are not on the team', async () => {
    await signInAsNew()

    expect(await (await fetchWeb('?withAdminInfo=true')).text()).not.toContain(
      OWNER_EMAIL,
    )
    expect(await (await fetchWebs('?withAdminInfo=true')).text()).not.toContain(
      OWNER_EMAIL,
    )
    expect((await fetchTeam()).status).toBe(403)
  })

  it('shows an editor their own team, with only the details the table needs', async () => {
    const { user } = await createUserWithWebAccess(webId, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    const { web } = await (await fetchWeb('?withAdminInfo=true')).json()
    const { webAccess } = await (await fetchTeam()).json()

    for (const team of [web.webAccess, webAccess]) {
      const owner = team.find((a: { email: string }) => a.email === OWNER_EMAIL)
      expect(new Set(Object.keys(owner.user))).toEqual(
        new Set(['id', 'name', 'role']),
      )
    }
    // The list covers every web, so it is for site admins only.
    expect(await (await fetchWebs('?withAdminInfo=true')).text()).not.toContain(
      OWNER_EMAIL,
    )
  })

  it('shows a site admin every team', async () => {
    await signInAsNew('admin')

    expect(await (await fetchWeb('?withAdminInfo=true')).text()).toContain(
      OWNER_EMAIL,
    )
    expect(await (await fetchWebs('?withAdminInfo=true')).text()).toContain(
      OWNER_EMAIL,
    )
    expect((await fetchTeam()).status).toBe(200)
  })
})
