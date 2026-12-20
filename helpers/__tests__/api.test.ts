import { afterEach, describe, expect, test, vi } from 'vitest'
import { ApiError, apiFetch } from '@helpers/api'

function respondWith(body: string, init: ResponseInit = {}) {
  const fetch = vi.fn(() => Promise.resolve(new Response(body, init)))
  vi.stubGlobal('fetch', fetch)
  return fetch
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('apiFetch', () => {
  test('resolves to the parsed body of an OK response', async () => {
    respondWith(JSON.stringify({ data: [{ id: 1 }] }))

    await expect(apiFetch('/api/categories')).resolves.toEqual({
      data: [{ id: 1 }],
    })
  })

  test('sends `json` as a JSON body', async () => {
    const fetch = respondWith('{}')

    await apiFetch('/api/tags', { method: 'POST', json: { label: 'Repair' } })

    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.body).toBe('{"label":"Repair"}')
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/json' })
  })

  test("throws on a non-OK response, with the server's `error`", async () => {
    respondWith(JSON.stringify({ error: 'A tag with that label exists' }), {
      status: 409,
    })

    const error = await apiFetch('/api/tags').catch((e) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      message: 'A tag with that label exists',
      status: 409,
    })
  })

  test("falls back to the server's `message`", async () => {
    respondWith(JSON.stringify({ message: 'Web not found' }), { status: 404 })

    await expect(apiFetch('/api/webs/nowhere')).rejects.toThrow('Web not found')
  })

  test('uses a plain-text error body as the message', async () => {
    respondWith('Listing not found in this web', { status: 404 })

    await expect(apiFetch('/api/listings/x')).rejects.toThrow(
      'Listing not found in this web',
    )
  })

  test('still throws when the server says nothing', async () => {
    respondWith('', { status: 500 })

    await expect(apiFetch('/api/admin/stats')).rejects.toThrow(
      'Something went wrong (500)',
    )
  })
})
