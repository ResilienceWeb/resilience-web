import { renderPage } from '@/test/render'
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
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

const MARKUP = '#"><img alt="injected" src="x">'

describe('ListingsMap', () => {
  afterEach(() => {
    // @ts-expect-error -- removes the own property a test defined, restoring jsdom's
    delete document.fullscreenEnabled
    vi.restoreAllMocks()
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

  // The Transition web's categories have a colour but no icon.
  it('draws a listing whose category has no icon in its category colour', async () => {
    // jsdom lays nothing out, and the cluster layer only draws markers that
    // fall inside the map's visible size.
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600)

    const { container } = renderPage(
      <ListingsMap
        webSlug="transition"
        items={[
          {
            ...ITEMS[0],
            category: { label: 'Europe', color: '#f28c28' },
          },
        ]}
        categories={[{ label: 'Europe' }]}
      />,
    )

    await screen.findByRole('button', { name: 'Zoom in' })
    await expect
      .poll(() => container.querySelector('.custom-icon div'))
      .not.toBeNull()
    expect(
      container.querySelector<HTMLElement>('.custom-icon div')?.style
        .borderColor,
    ).toBe('rgb(242, 140, 40)')
  })

  // Leaflet takes markers and popups as HTML strings, so nothing escapes them.
  it.each([
    ['category colour', { category: { label: 'Food', color: MARKUP } }],
    ['slug', { slug: MARKUP }],
  ])('never turns a %s into markup', async (_field, overrides) => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600)

    const { container, user } = renderPage(
      <ListingsMap
        webSlug="bristol"
        items={[{ ...ITEMS[0], description: 'Food for all', ...overrides }]}
        categories={[{ label: 'Food' }]}
      />,
    )

    await expect
      .poll(() => container.querySelector('.custom-icon'))
      .not.toBeNull()
    expect(screen.queryByAltText('injected')).not.toBeInTheDocument()

    await user.click(container.querySelector('.custom-icon') as HTMLElement)
    expect(await screen.findByText('View details')).toBeInTheDocument()
    expect(screen.queryByAltText('injected')).not.toBeInTheDocument()
  })
})
