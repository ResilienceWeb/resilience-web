import { listing } from '@/test/fixtures/listing'
import { stubListings } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { renderPage } from '@/test/render'
import { signInAs } from '@/test/session'
import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import SidebarContent from '../SidebarContent.tsx'

const EDITING_LINKS = [/^Suggestions/, 'Categories & Tags', /^Reports/, 'Team']

function renderSidebar({
  canEdit,
  listings = [],
  reportStatuses = [],
}: {
  canEdit: boolean
  listings?: Listing[]
  reportStatuses?: string[]
}) {
  server.use(
    stubListings(listings),
    http.get('/api/webs/:slug/reports', () =>
      HttpResponse.json({
        reports: reportStatuses.map((status, id) => ({ id, status })),
      }),
    ),
    http.get('/api/web-access/check', () =>
      HttpResponse.json({ canEdit, isOwner: false }),
    ),
    http.get('/api/webs/:slug', () =>
      HttpResponse.json({ web: { id: 3, slug: 'bristol', features: [] } }),
    ),
  )
  return renderPage(<SidebarContent closeMenu={() => {}} />, {
    selectedWeb: { slug: 'bristol', id: 3 },
  })
}

describe('the admin sidebar', () => {
  beforeEach(() => signInAs({ id: 'u1', email: 'someone@example.com' }))

  it('hides the editing links from someone who cannot edit the web', async () => {
    renderSidebar({ canEdit: false })

    await waitFor(() => {
      for (const name of EDITING_LINKS) {
        expect(screen.queryByRole('link', { name })).not.toBeInTheDocument()
      }
    })
    expect(screen.getByRole('link', { name: 'Listings' })).toBeInTheDocument()

    expect(
      screen.queryByRole('button', { name: /advanced/i }),
    ).not.toBeInTheDocument()
  })

  it('offers them to someone who can', async () => {
    const { user } = renderSidebar({ canEdit: true })

    for (const name of EDITING_LINKS) {
      expect(await screen.findByRole('link', { name })).toBeInTheDocument()
    }
    await user.click(screen.getByRole('button', { name: /advanced/i }))
    expect(
      screen.getByRole('link', { name: 'Import from CSV' }),
    ).toBeInTheDocument()
  })

  it('counts the proposed listings, suggested edits and open reports waiting', async () => {
    renderSidebar({
      canEdit: true,
      listings: [
        listing({ id: 1, pending: true }),
        listing({ id: 2, edits: [{ id: 8 }] }),
        listing({ id: 3 }),
      ],
      reportStatuses: ['OPEN', 'RESOLVED', 'DISMISSED'],
    })

    expect(
      await screen.findByRole('link', { name: /^Suggestions\s*2$/ }),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole('link', { name: /^Reports\s*1$/ }),
    ).toBeInTheDocument()
  })

  it('shows 0 when nothing is waiting', async () => {
    renderSidebar({ canEdit: true })

    expect(
      await screen.findByRole('link', { name: /^Suggestions\s*0$/ }),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole('link', { name: /^Reports\s*0$/ }),
    ).toBeInTheDocument()
  })
})
