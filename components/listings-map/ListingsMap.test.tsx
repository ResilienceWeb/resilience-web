import { renderPage } from '@/test/render'
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import ListingsMap from './ListingsMap'

const ITEMS = [
  {
    id: 1,
    label: 'Sustainable Food',
    slug: 'sustainable-food',
    category: { label: 'Food', color: '#b0e3c1' },
    tags: [],
    location: { latitude: '51.45', longitude: '-2.58' },
  },
]

describe('ListingsMap', () => {
  afterEach(() => {
    // @ts-expect-error -- removes the own property a test defined, restoring jsdom's
    delete document.fullscreenEnabled
  })

  // iPhone Safari has no element fullscreen API, and neither does jsdom.
  it('offers no fullscreen button when the browser cannot go fullscreen', async () => {
    renderPage(
      <ListingsMap
        webSlug="bristol"
        items={ITEMS}
        categories={[{ label: 'Food' }]}
      />,
    )

    expect(
      await screen.findByRole('button', { name: 'Zoom in' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Fullscreen' }),
    ).not.toBeInTheDocument()
  })

  it('offers a fullscreen button when the browser can go fullscreen', async () => {
    Object.defineProperty(document, 'fullscreenEnabled', {
      value: true,
      configurable: true,
    })

    renderPage(
      <ListingsMap
        webSlug="bristol"
        items={ITEMS}
        categories={[{ label: 'Food' }]}
      />,
    )

    expect(
      await screen.findByRole('button', { name: 'Fullscreen' }),
    ).toBeInTheDocument()
  })
})
