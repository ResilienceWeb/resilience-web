import { createUserWithWebAccess, createWeb } from '@/test/factories'
import { request } from '@/test/http'
import { signInAs } from '@/test/session'
import { WebRole } from '@prisma-client'
import type { DehydratedState } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { GET } from '../../api/web-access/route.ts'
import Layout from '../layout.tsx'

// The layout reads the request headers to find the session, which only exists
// while Next is serving a request.
vi.mock('next/headers', () => ({
  headers: vi.fn(() => Promise.resolve(new Headers())),
}))

async function prefetchedWebAccess() {
  const element = await Layout({ children: null })
  const { queries } = element.props.state as DehydratedState
  return queries.find((query) => query.queryKey[0] === 'my-web-access')?.state
    .data
}

describe('admin layout', () => {
  it('hydrates the web access the client would fetch from /api/web-access', async () => {
    const bristol = await createWeb({ slug: 'bristol', title: 'Bristol' })
    const leeds = await createWeb({ slug: 'leeds', title: 'Leeds' })
    const { user } = await createUserWithWebAccess(bristol.id, WebRole.OWNER)
    await createUserWithWebAccess(leeds.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    const fromApi = await (await GET(request('/api/web-access'))).json()
    const hydrated = await prefetchedWebAccess()

    expect(hydrated).toEqual(fromApi.webAccess)
    expect(hydrated).toEqual([
      expect.objectContaining({
        role: WebRole.OWNER,
        web: expect.objectContaining({ slug: 'bristol' }),
      }),
    ])
  })
})
