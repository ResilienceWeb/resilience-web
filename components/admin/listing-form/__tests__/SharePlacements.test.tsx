import { recordRequests, stubCategories } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { renderPage } from '@/test/render'
import { signInAs } from '@/test/session'
import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import SharePlacements from '../SharePlacements'

const bristol = { id: 1, slug: 'bristol', title: 'Bristol' }
const cambridge = { id: 2, slug: 'cambridge', title: 'Cambridge' }

function stubPlatform({
  bristolSharing,
  capabilities,
}: {
  bristolSharing: boolean
  capabilities: string[]
}) {
  server.use(
    http.get('/api/webs', () =>
      HttpResponse.json({
        data: [
          {
            ...bristol,
            features: [{ feature: 'share-listings', enabled: bristolSharing }],
          },
          { ...cambridge, features: [] },
          { id: 3, slug: 'oxford', title: 'Oxford', features: [] },
        ],
      }),
    ),
    http.get('/api/users', () =>
      HttpResponse.json({
        data: { id: 'editor', email: 'editor@example.com', capabilities },
      }),
    ),
  )
}

const renderSharing = () =>
  renderPage(
    <SharePlacements
      listingId={10}
      listingTitle="Food Hub"
      currentWebId={bristol.id}
      currentWebTitle={bristol.title}
      currentSlug="food-hub"
      sharedWith={[]}
    />,
  )

describe('SharePlacements', () => {
  beforeEach(() => {
    signInAs({ id: 'editor', email: 'editor@example.com' })
  })

  it('offers sharing to an editor who has been given the capability', async () => {
    stubPlatform({ bristolSharing: false, capabilities: ['share-listings'] })

    renderSharing()

    expect(
      await screen.findByText('Share this listing across multiple webs.'),
    ).toBeInTheDocument()
  })

  it('offers sharing when the web has it switched on', async () => {
    stubPlatform({ bristolSharing: true, capabilities: [] })

    renderSharing()

    expect(
      await screen.findByText('Share this listing across multiple webs.'),
    ).toBeInTheDocument()
  })

  it('hides sharing from an editor when neither they nor their web can share', async () => {
    let userLoaded = false
    stubPlatform({ bristolSharing: false, capabilities: [] })
    server.use(
      http.get('/api/users', () => {
        userLoaded = true
        return HttpResponse.json({
          data: { id: 'editor', email: 'editor@example.com', capabilities: [] },
        })
      }),
    )

    renderSharing()

    await waitFor(() => expect(userLoaded).toBe(true))
    expect(
      screen.queryByText('Share this listing across multiple webs.'),
    ).not.toBeInTheDocument()
  })

  it('shares through a dialog and lists the new web without reloading', async () => {
    stubPlatform({ bristolSharing: true, capabilities: [] })
    const share = recordRequests({
      placement: { webId: cambridge.id, slug: 'food-hub', web: cambridge },
    })
    server.use(
      stubCategories([{ id: 7, label: 'Food' }]),
      http.post('/api/listing/10/share', share.resolver),
    )

    const { user } = renderSharing()

    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    await user.click(
      await screen.findByRole('button', { name: 'Share to another web…' }),
    )

    const dialog = await screen.findByRole('dialog', {
      name: 'Share to another web',
    })
    await user.click(within(dialog).getByRole('combobox', { name: 'Web' }))
    await user.click(await screen.findByRole('option', { name: 'Cambridge' }))
    await user.click(within(dialog).getByRole('combobox', { name: 'Category' }))
    await user.click(await screen.findByRole('option', { name: 'Food' }))
    await user.click(within(dialog).getByRole('button', { name: 'Share' }))

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(share.calls[0]?.body).toEqual({
      webId: cambridge.id,
      slug: 'food-hub',
      categoryId: 7,
    })
    expect(screen.getByText('Cambridge')).toBeInTheDocument()
  })

  it('narrows the webs to pick from as you type', async () => {
    stubPlatform({ bristolSharing: true, capabilities: [] })
    const { user } = renderSharing()

    await user.click(
      await screen.findByRole('button', { name: 'Share to another web…' }),
    )
    const dialog = await screen.findByRole('dialog', {
      name: 'Share to another web',
    })
    await user.click(within(dialog).getByRole('combobox', { name: 'Web' }))
    await user.type(await screen.findByPlaceholderText('Search webs…'), 'oxf')

    expect(screen.queryByRole('option', { name: 'Cambridge' })).toBeNull()
    expect(screen.getByRole('option', { name: 'Oxford' })).toBeInTheDocument()

    await user.click(screen.getByRole('option', { name: 'Oxford' }))

    expect(
      within(dialog).getByRole('combobox', { name: 'Web' }),
    ).toHaveTextContent('Oxford')
  })

  it('keeps the dialog open and explains when sharing fails', async () => {
    stubPlatform({ bristolSharing: true, capabilities: [] })
    server.use(
      stubCategories([]),
      http.post('/api/listing/10/share', () =>
        HttpResponse.json(
          { error: 'That slug is already taken in Cambridge.' },
          { status: 409 },
        ),
      ),
    )

    const { user } = renderSharing()

    await user.click(
      await screen.findByRole('button', { name: 'Share to another web…' }),
    )
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('combobox', { name: 'Web' }))
    await user.click(await screen.findByRole('option', { name: 'Cambridge' }))
    await user.click(within(dialog).getByRole('button', { name: 'Share' }))

    expect(
      await within(dialog).findByText(
        'That slug is already taken in Cambridge.',
      ),
    ).toBeInTheDocument()
  })
})
