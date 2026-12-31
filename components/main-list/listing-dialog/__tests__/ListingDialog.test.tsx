import { recordRequests, stubWebDescriptions } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { renderPage } from '@/test/render'
import { screen, within } from '@testing-library/react'
import { http } from 'msw'
import { describe, expect, it } from 'vitest'
import ListingDialog from '../ListingDialog.tsx'

const item = {
  label: 'Food Hub',
  slug: 'food-hub',
  description: '',
  category: { label: 'Food', color: '#b0e3c1', icon: 'default' },
  tags: [],
}

function renderDialog(alsoListedIn?: AlsoListedIn[]) {
  renderPage(
    <ListingDialog
      webSlug="bristol"
      isOpen
      item={{ ...item, alsoListedIn }}
      onClose={() => {}}
    />,
  )
  return screen.getByRole('dialog', { name: /food hub/i })
}

describe('the listing dialog', () => {
  it('links to the listing in the other webs it is part of', () => {
    const dialog = renderDialog([
      { slug: 'hub-in-bath', web: { slug: 'bath', title: 'Bath' } },
    ])

    expect(within(dialog).getByText(/also on/i)).toBeInTheDocument()
    expect(within(dialog).getByRole('link', { name: 'Bath' })).toHaveAttribute(
      'href',
      expect.stringMatching(/bath\..*\/hub-in-bath$/),
    )
  })

  it('says nothing about other webs when it is only in this one', () => {
    const dialog = renderDialog()

    expect(within(dialog).queryByText(/also on/i)).toBeNull()
  })
})

describe("the listing dialog's tags", () => {
  it("show the tag's icon", () => {
    renderPage(
      <ListingDialog
        webSlug="bristol"
        isOpen
        item={{
          ...item,
          tags: [{ id: 1, label: 'Food aid', icon: 'gm:food-bank' }],
        }}
        onClose={() => {}}
      />,
    )

    const chip = screen.getByRole('link', { name: 'Food aid' })
    expect(chip.querySelector('image')).toHaveAttribute(
      'href',
      '/icons/green-map/food-bank.svg',
    )
  })
})

describe("the listing dialog's description", () => {
  it("loads a web page listing's description when it opens", async () => {
    server.use(
      stubWebDescriptions({
        'food-hub': '<p>Surplus food shared every Saturday.</p>',
      }),
    )
    const { description: _, ...withoutDescription } = item
    renderPage(
      <ListingDialog
        webSlug="bristol"
        isOpen
        item={withoutDescription}
        onClose={() => {}}
      />,
    )

    expect(
      await screen.findByText('Surplus food shared every Saturday.'),
    ).toBeInTheDocument()
  })

  it('shows a description the listing already carries without fetching', () => {
    const requests = recordRequests({ data: {} })
    server.use(http.get('/api/webs/:slug/descriptions', requests.resolver))
    renderPage(
      <ListingDialog
        webSlug="bristol"
        isOpen
        item={{ ...item, description: '<p>Our own words.</p>' }}
        onClose={() => {}}
      />,
    )

    expect(screen.getByText('Our own words.')).toBeInTheDocument()
    expect(requests.calls).toHaveLength(0)
  })
})

describe("the listing dialog's icon-only controls", () => {
  it('can copy the link to the listing from the keyboard', async () => {
    const { user } = renderPage(
      <ListingDialog webSlug="bristol" isOpen item={item} onClose={() => {}} />,
    )

    screen.getByRole('button', { name: /copy link/i }).focus()
    await user.keyboard('{Enter}')

    expect(await navigator.clipboard.readText()).toMatch(/\/food-hub$/)
  })

  it('names the platform each social link goes to', () => {
    renderPage(
      <ListingDialog
        webSlug="bristol"
        isOpen
        item={{
          ...item,
          socials: [
            { platform: 'instagram', url: 'https://instagram.com/foodhub' },
          ],
        }}
        onClose={() => {}}
      />,
    )

    expect(screen.getByRole('link', { name: 'Instagram' })).toHaveAttribute(
      'href',
      'https://instagram.com/foodhub',
    )
  })
})
