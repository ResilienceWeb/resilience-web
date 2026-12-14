import { server } from '@/test/msw/server'
import { renderPage } from '@/test/render'
import { signInAs } from '@/test/session'
import { screen, waitFor } from '@testing-library/react'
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
})
