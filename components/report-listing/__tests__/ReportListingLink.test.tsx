import type { ReactNode } from 'react'
import { recordRequests } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { renderPage } from '@/test/render'
import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import ReportListingLink from '../ReportListingLink.tsx'

// Google's script can't load here; the token it would hand back is all the
// form needs from it.
vi.mock('next-recaptcha-v3', () => ({
  ReCaptchaProvider: ({ children }: { children: ReactNode }) => children,
  useReCaptcha: () => ({ executeRecaptcha: () => Promise.resolve('token') }),
}))

const renderLink = () =>
  renderPage(
    <ReportListingLink
      webSlug="bristol"
      listingSlug="bike-kitchen"
      listingTitle="Bike Kitchen"
      editUrl="/edit/bristol/bike-kitchen"
    />,
  )

describe('reporting a listing', () => {
  it('sends the reason, details and email to the web the listing is in', async () => {
    const reported = recordRequests({ result: 'Report sent' })
    server.use(http.post('/api/webs/:slug/reports', reported.resolver))
    const { user } = renderLink()

    await user.click(
      screen.getByRole('button', { name: 'Report this listing' }),
    )
    await user.click(await screen.findByLabelText(/no longer running/i))
    await user.type(screen.getByLabelText(/^details/i), 'Closed in the summer')
    await user.type(screen.getByLabelText(/your email/i), 'me@example.org')
    await user.click(screen.getByRole('button', { name: 'Send report' }))

    await waitFor(() => expect(reported.calls).toHaveLength(1))
    expect(reported.calls[0]?.url.pathname).toBe('/api/webs/bristol/reports')
    expect(reported.calls[0]?.body).toMatchObject({
      listing: 'bike-kitchen',
      reason: 'NO_LONGER_RUNNING',
      details: 'Closed in the summer',
      email: 'me@example.org',
    })
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
  })

  it('asks for an email before sending a removal request', async () => {
    const reported = recordRequests()
    server.use(http.post('/api/webs/:slug/reports', reported.resolver))
    const { user } = renderLink()

    await user.click(
      screen.getByRole('button', { name: 'Report this listing' }),
    )
    await user.click(await screen.findByLabelText(/remove my organisation/i))
    await user.click(screen.getByRole('button', { name: 'Send report' }))

    expect(
      await screen.findByText(/email is needed so the team can confirm/i),
    ).toBeInTheDocument()
    expect(reported.calls).toHaveLength(0)
  })

  it('asks what is wrong when the reason is "Something else"', async () => {
    const { user } = renderLink()

    await user.click(
      screen.getByRole('button', { name: 'Report this listing' }),
    )
    await user.click(await screen.findByLabelText(/something else/i))
    await user.click(screen.getByRole('button', { name: 'Send report' }))

    expect(
      await screen.findByText("Tell the team what's wrong", {
        selector: 'p[id]',
      }),
    ).toBeInTheDocument()
  })

  it('points to "Edit listing" when the details are wrong', async () => {
    const { user } = renderLink()

    await user.click(
      screen.getByRole('button', { name: 'Report this listing' }),
    )
    await user.click(await screen.findByLabelText(/wrong or out of date/i))

    expect(screen.getByRole('link', { name: 'Edit listing' })).toHaveAttribute(
      'href',
      '/edit/bristol/bike-kitchen',
    )
  })

  it("keeps the dialog open and says why when the report can't be sent", async () => {
    server.use(
      http.post('/api/webs/:slug/reports', () =>
        HttpResponse.json(
          { error: 'You have sent several reports already.' },
          { status: 429 },
        ),
      ),
    )
    const { user } = renderLink()

    await user.click(
      screen.getByRole('button', { name: 'Report this listing' }),
    )
    await user.click(await screen.findByLabelText(/no longer running/i))
    await user.click(screen.getByRole('button', { name: 'Send report' }))

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Send report' })).toBeEnabled(),
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
