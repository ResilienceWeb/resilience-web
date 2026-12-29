import { webData } from '@/test/fixtures/web'
import { setRoute } from '@/test/next-navigation'
import { renderPage } from '@/test/render'
import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import Web from '../Web.tsx'

vi.mock('@helpers/analytics', () => ({ trackWebEvent: vi.fn() }))

describe("a web page's heading", () => {
  it('names the web and links to its about page', async () => {
    renderPage(
      <Web
        data={webData([{ title: 'Community Kitchen', category: 'Community' }])}
        features={[]}
        webId={1}
        webName="Bristol"
        webIsPublished
        webSlug="bristol"
      />,
      { searchParams: { view: 'list' } },
    )

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Bristol' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'About this web' }),
    ).toHaveAttribute('href', expect.stringMatching(/bristol\.[^/]*\/web$/))
  })
})

describe("a web page's listing links", () => {
  // The same page is served at bristol.<host>/ and at www.<host>/bristol. On
  // the second, a bare `/community-kitchen` would be read as a web of that name.
  it("go to the listing on the web's own host, whichever host shows the page", async () => {
    setRoute({ params: { subdomain: 'bristol' }, pathname: '/bristol' })

    renderPage(
      <Web
        data={webData([{ title: 'Community Kitchen', category: 'Community' }])}
        features={[]}
        webId={1}
        webName="Bristol"
        webIsPublished
        webSlug="bristol"
      />,
      { searchParams: { view: 'list' } },
    )

    expect(
      await screen.findByRole('link', { name: /community kitchen/i }),
    ).toHaveAttribute(
      'href',
      expect.stringMatching(/^https?:\/\/bristol\.[^/]*\/community-kitchen$/),
    )
  })
})
