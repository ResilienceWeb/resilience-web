import { act } from 'react'
import { recordRequests } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { router } from '@/test/next-navigation'
import { renderPage } from '@/test/render'
import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import WebDashboardPage from '../page.tsx'

const web = {
  id: 1,
  title: 'Food Hub',
  slug: 'food-hub',
  published: false,
  listings: [],
  features: [],
  relations: [],
  webAccess: [
    {
      id: 1,
      email: 'owner@example.com',
      role: 'OWNER',
      webId: 1,
      createdAt: '2026-12-01T10:00:00.000Z',
      user: { id: 'u1', name: 'Owner', role: 'user' },
    },
  ],
}

describe('the manage web screen', () => {
  it('deletes a web that is not a place and emails its team, once confirmed', async () => {
    const deleted = recordRequests()
    server.use(
      http.get('/api/webs/:slug', () => HttpResponse.json({ web })),
      http.get('/api/web-access', () =>
        HttpResponse.json({ webAccess: web.webAccess, invites: [] }),
      ),
      http.delete('/api/webs/:slug/delete', deleted.resolver),
    )

    // The page reads its params with `use()`, which suspends the first render
    const params = Promise.resolve({ webSlug: 'food-hub' })
    const { user } = await act(async () => {
      const page = renderPage(<WebDashboardPage params={params} />)
      await params
      return page
    })

    await user.click(await screen.findByRole('button', { name: /Not a place/ }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('owner@example.com')
    expect(deleted.calls).toHaveLength(0)

    await user.click(
      within(dialog).getByRole('button', { name: 'Delete and send email' }),
    )

    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith('/admin/manage-webs'),
    )
    expect(deleted.calls).toHaveLength(1)
    expect(deleted.calls[0]?.url.search).toBe('?reason=not-a-place')
  })
})
