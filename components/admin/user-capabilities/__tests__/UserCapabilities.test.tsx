import { recordRequests } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { renderPage } from '@/test/render'
import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import UserCapabilities from '../UserCapabilities'

const stubCapabilities = (capabilities: string[]) =>
  http.get('/api/users/:id/capabilities', () =>
    HttpResponse.json({ data: capabilities }),
  )

describe('UserCapabilities', () => {
  it('shows a capability the person already has as switched on', async () => {
    server.use(stubCapabilities(['share-listings']))

    renderPage(<UserCapabilities userId="person-1" />)

    const toggle = await screen.findByRole('switch', {
      name: 'Share listings across webs',
    })
    await waitFor(() => expect(toggle).toBeChecked())
  })

  it('grants a capability when a site admin switches it on', async () => {
    const updates = recordRequests({ data: ['share-listings'] })
    server.use(
      stubCapabilities([]),
      http.put('/api/users/:id/capabilities', updates.resolver),
    )

    const { user } = renderPage(<UserCapabilities userId="person-1" />)
    const toggle = await screen.findByRole('switch', {
      name: 'Share listings across webs',
    })
    await waitFor(() => expect(toggle).toBeEnabled())
    await user.click(toggle)

    await waitFor(() => expect(updates.calls).toHaveLength(1))
    expect(updates.calls[0]?.url.pathname).toBe(
      '/api/users/person-1/capabilities',
    )
    expect(updates.calls[0]?.body).toEqual({
      capability: 'share-listings',
      enabled: true,
    })
    await waitFor(() => expect(toggle).toBeChecked())
  })
})
