import { listing } from '@/test/fixtures/listing'
import { stubListings } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { renderPage } from '@/test/render'
import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import SuggestionsPage from '../page.tsx'

/**
 * The web's queue of proposed listings and suggested edits. Each one waiting
 * has to lead somewhere the team can act on it, otherwise it sits here, and a
 * suggested edit keeps its listing locked.
 */

function stubListingEditsForWeb(listingEdits: unknown[]) {
  server.use(
    http.get('/api/webs/:slug/listing-edits', () =>
      HttpResponse.json({ listingEdits }),
    ),
  )
}

const edit = (overrides: Record<string, unknown>) => ({
  id: 1,
  accepted: false,
  createdAt: '2026-10-01T10:00:00.000Z',
  user: { name: 'Sam', email: 'sam@example.com' },
  listing: { id: 12, title: 'Bike Kitchen', slug: 'bike-kitchen' },
  ...overrides,
})

const rowFor = async (title: string) =>
  (await screen.findByText(title)).closest('tr') as HTMLElement

beforeEach(() => {
  server.use(stubListings([]))
})

describe('proposed listings', () => {
  it('links each one to its review screen, leaving out published listings', async () => {
    stubListingEditsForWeb([])
    server.use(
      stubListings([
        listing({ id: 1, title: 'Repair Cafe', pending: true }),
        listing({ id: 2, title: 'Wild Swimming' }),
      ]),
    )

    renderPage(<SuggestionsPage />, { selectedWeb: { slug: 'bristol' } })

    expect(
      within(await rowFor('Repair Cafe')).getByRole('link', { name: 'Review' }),
    ).toHaveAttribute('href', '/admin/listings/repair-cafe')
    expect(screen.queryByText('Wild Swimming')).not.toBeInTheDocument()
  })
})

describe('suggested edits', () => {
  it('links a pending suggestion to its review screen', async () => {
    stubListingEditsForWeb([edit({})])

    renderPage(<SuggestionsPage />, { selectedWeb: { slug: 'bristol' } })

    const review = within(await rowFor('Bike Kitchen')).getByRole('link', {
      name: 'Review',
    })
    expect(review).toHaveAttribute('href', '/admin/listings/bike-kitchen/edits')
  })

  it('has nothing to review once a suggestion is accepted', async () => {
    stubListingEditsForWeb([edit({ accepted: true })])

    renderPage(<SuggestionsPage />, { selectedWeb: { slug: 'bristol' } })

    expect(
      within(await rowFor('Bike Kitchen')).queryByRole('link'),
    ).not.toBeInTheDocument()
  })
})
