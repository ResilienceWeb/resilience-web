import { webData } from '@/test/fixtures/web'
import { renderPage } from '@/test/render'
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Network from './Network'

// The graph draws on a canvas, which jsdom does not implement.
vi.mock('react-force-graph-2d', () => ({ default: () => <canvas /> }))

const renderNetwork = () =>
  renderPage(
    <Network
      data={webData([{ title: 'Sustainable Food', category: 'Food' }])}
      selectedId={null}
      setSelectedId={() => {}}
      webId={1}
      webSlug="bristol"
    />,
  )

describe('Network', () => {
  afterEach(() => {
    // @ts-expect-error -- removes the own property a test defined, restoring jsdom's
    delete document.fullscreenEnabled
  })

  // iPhone Safari has no element fullscreen API, and neither does jsdom.
  it('offers no fullscreen button when the browser cannot go fullscreen', () => {
    renderNetwork()

    expect(
      screen.queryByRole('button', { name: 'Enter Fullscreen' }),
    ).not.toBeInTheDocument()
  })

  it('offers a fullscreen button when the browser can go fullscreen', async () => {
    Object.defineProperty(document, 'fullscreenEnabled', {
      value: true,
      configurable: true,
    })

    renderNetwork()

    expect(
      await screen.findByRole('button', { name: 'Enter Fullscreen' }),
    ).toBeInTheDocument()
  })
})
