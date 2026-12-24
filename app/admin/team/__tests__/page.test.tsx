import { recordRequests } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { renderPage } from '@/test/render'
import { signInAs } from '@/test/session'
import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import TeamPage from '../page.tsx'

const OWNER = { id: 'owner', email: 'owner@example.com' }

function stubTeam({ isOwner }: { isOwner: boolean }) {
  server.use(
    http.get('/api/web-access/check', () => HttpResponse.json({ isOwner })),
    http.get('/api/web-access', () =>
      HttpResponse.json({
        webAccess: [
          { id: 1, email: OWNER.email, role: 'OWNER', user: { ...OWNER } },
        ],
        invites: [{ id: 7, email: 'new@example.com', role: 'EDITOR' }],
      }),
    ),
    http.get('/api/webs', () => HttpResponse.json({ data: [] })),
  )
}

const renderTeam = () =>
  renderPage(<TeamPage />, { selectedWeb: { slug: 'bristol', id: 1 } })

const inviteRow = async () =>
  (await screen.findByText('new@example.com')).closest('tr')!

describe('pending invites on the team page', () => {
  beforeEach(() => signInAs(OWNER))

  it('lists them, and lets an owner cancel one', async () => {
    stubTeam({ isOwner: true })
    const cancelled = recordRequests()
    server.use(http.delete('*/api/users/invite', cancelled.resolver))
    const { user } = renderTeam()

    const row = within(await inviteRow())
    expect(row.getByText('Invite pending')).toBeInTheDocument()
    await user.click(await row.findByRole('button', { name: 'Cancel invite' }))

    await waitFor(() => expect(cancelled.calls).toHaveLength(1))
    expect(cancelled.calls[0]?.body).toEqual({
      email: 'new@example.com',
      webId: 1,
    })
  })

  it('shows them to an editor without a way to cancel', async () => {
    stubTeam({ isOwner: false })
    renderTeam()

    const row = within(await inviteRow())
    expect(row.getByText('Invite pending')).toBeInTheDocument()
    expect(row.queryByRole('button')).not.toBeInTheDocument()
  })
})
