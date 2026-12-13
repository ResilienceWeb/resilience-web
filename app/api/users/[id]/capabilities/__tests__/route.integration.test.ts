import { createUser } from '@/test/factories'
import { params, request } from '@/test/http'
import { signInAs } from '@/test/session'
import { describe, expect, it } from 'vitest'
import { GET, PUT } from '../route'

const put = (userId: string, body: unknown) =>
  PUT(
    request(`/api/users/${userId}/capabilities`, { method: 'PUT', body }),
    params({ id: userId }),
  )

const get = (userId: string) =>
  GET(request(`/api/users/${userId}/capabilities`), params({ id: userId }))

async function signInAsSiteAdmin() {
  const admin = await createUser({ role: 'admin' })
  signInAs({ id: admin.id, email: admin.email, role: 'admin' })
}

describe('/api/users/[id]/capabilities', () => {
  it('only lets site admins grant capabilities', async () => {
    const person = await createUser()
    signInAs({ id: person.id, email: person.email })

    const response = await put(person.id, {
      capability: 'share-listings',
      enabled: true,
    })

    expect(response.status).toBe(403)
  })

  it('only lets site admins see them', async () => {
    const person = await createUser()
    signInAs({ id: person.id, email: person.email })

    expect((await get(person.id)).status).toBe(403)
  })

  it('grants a capability and takes it away again', async () => {
    await signInAsSiteAdmin()
    const person = await createUser()

    const granted = await put(person.id, {
      capability: 'share-listings',
      enabled: true,
    })
    expect(await granted.json()).toEqual({ data: ['share-listings'] })

    await put(person.id, { capability: 'share-listings', enabled: true })
    expect(await (await get(person.id)).json()).toEqual({
      data: ['share-listings'],
    })

    const removed = await put(person.id, {
      capability: 'share-listings',
      enabled: false,
    })
    expect(await removed.json()).toEqual({ data: [] })
  })

  it("won't grant a web feature that changes what a web shows", async () => {
    await signInAsSiteAdmin()
    const person = await createUser()

    const response = await put(person.id, {
      capability: 'show-map',
      enabled: true,
    })

    expect(response.status).toBe(400)
  })

  it('404s for someone who does not exist', async () => {
    await signInAsSiteAdmin()

    const response = await put('nobody', {
      capability: 'share-listings',
      enabled: true,
    })

    expect(response.status).toBe(404)
  })
})
