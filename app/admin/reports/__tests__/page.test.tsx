import { recordRequests } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { renderPage } from '@/test/render'
import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import ReportsPage from '../page.tsx'

const report = (overrides: Record<string, unknown>) => ({
  id: 1,
  createdAt: '2026-12-01T10:00:00.000Z',
  reason: 'WRONG',
  details: null,
  reporterEmail: null,
  status: 'OPEN',
  closedAt: null,
  closingNote: null,
  closedBy: null,
  listing: { id: 12, title: 'Bike Kitchen', slug: 'bike-kitchen' },
  ...overrides,
})

const stubReports = (reports: unknown[]) =>
  server.use(
    http.get('/api/webs/:slug/reports', () => HttpResponse.json({ reports })),
  )

describe('the reports screen', () => {
  it('groups reports under their listing, with how many are open', async () => {
    stubReports([
      report({ id: 1 }),
      report({ id: 2, reason: 'NO_LONGER_RUNNING' }),
      report({
        id: 3,
        status: 'RESOLVED',
        closedAt: '2026-12-02T10:00:00.000Z',
      }),
      report({
        id: 4,
        listing: { id: 13, title: 'Repair Cafe', slug: 'repair-cafe' },
      }),
    ])

    renderPage(<ReportsPage />, { selectedWeb: { slug: 'bristol' } })

    const kitchen = await screen.findByRole('region', { name: 'Bike Kitchen' })
    expect(within(kitchen).getByText('2 open')).toBeInTheDocument()
    expect(within(kitchen).getByText('No longer running')).toBeInTheDocument()
    expect(
      within(kitchen).getAllByRole('button', { name: 'Resolve' }),
    ).toHaveLength(2)

    const cafe = screen.getByRole('region', { name: 'Repair Cafe' })
    expect(within(cafe).getByText('1 open')).toBeInTheDocument()
  })

  it('resolves a report with a note', async () => {
    stubReports([report({ id: 7, reporterEmail: 'reporter@example.org' })])
    const closed = recordRequests({ report: { id: 7 } })
    server.use(http.patch('/api/webs/:slug/reports/:id', closed.resolver))
    const { user } = renderPage(<ReportsPage />, {
      selectedWeb: { slug: 'bristol' },
    })

    await user.click(await screen.findByRole('button', { name: 'Resolve' }))
    expect(screen.getByText(/they'll get an email/i)).toBeInTheDocument()
    await user.type(screen.getByLabelText(/note/i), 'Fixed the website')
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Resolve',
      }),
    )

    await waitFor(() => expect(closed.calls).toHaveLength(1))
    expect(closed.calls[0]?.url.pathname).toBe('/api/webs/bristol/reports/7')
    expect(closed.calls[0]?.body).toEqual({
      status: 'RESOLVED',
      note: 'Fixed the website',
    })
  })

  it('says the reporter will not hear back when they left no email', async () => {
    stubReports([report({})])
    const { user } = renderPage(<ReportsPage />, {
      selectedWeb: { slug: 'bristol' },
    })

    await user.click(await screen.findByRole('button', { name: 'Dismiss' }))

    expect(screen.getByText(/won't hear back/i)).toBeInTheDocument()
  })

  it('shows how a closed report was handled, with nothing left to do', async () => {
    stubReports([
      report({
        status: 'DISMISSED',
        closedAt: '2026-12-03T10:00:00.000Z',
        closedBy: { name: 'Sam', email: 'sam@example.com' },
        closingNote: 'Still meets weekly',
      }),
    ])

    renderPage(<ReportsPage />, { selectedWeb: { slug: 'bristol' } })

    expect(
      await screen.findByText(
        /dismissed by sam on 3 dec 2026: still meets weekly/i,
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('All closed')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Resolve' }),
    ).not.toBeInTheDocument()
  })
})
