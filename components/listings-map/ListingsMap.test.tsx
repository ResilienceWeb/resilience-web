import { recordRequests, stubNearbyPlaces } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { renderPage } from '@/test/render'
import { screen } from '@testing-library/react'
import { http } from 'msw'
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

  it('shows nearby places only once a visitor asks for their layer', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600)
    server.use(
      stubNearbyPlaces([
        {
          id: 'way/1',
          kind: 'library',
          name: 'Central Library',
          lat: 51.45,
          lon: -2.58,
        },
        { id: 'node/2', kind: 'bike-repair', lat: 51.45, lon: -2.58 },
      ]),
    )

    const { container, user } = renderPage(
      <ListingsMap webSlug="bristol" items={ITEMS} categories={[]} />,
    )
    const markers = () => container.querySelectorAll('.nearby-place')

    await user.click(await screen.findByRole('button', { name: 'Also show' }))
    expect(markers()).toHaveLength(0)
    expect(
      screen.queryByRole('checkbox', { name: 'Growing and nature' }),
    ).not.toBeInTheDocument()

    const communitySpaces = screen.getByRole('checkbox', {
      name: 'Community spaces',
    })
    await user.click(communitySpaces)
    expect(markers()).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'Central Library' }))
    expect(await screen.findByText('Central Library')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'View on OpenStreetMap' }),
    ).toHaveAttribute('href', 'https://www.openstreetmap.org/way/1')

    await user.click(communitySpaces)
    expect(markers()).toHaveLength(0)
  })

  it('shows what is known about a nearby place', async () => {
    server.use(
      stubNearbyPlaces([
        {
          id: 'way/1',
          kind: 'library',
          name: 'Central Library',
          lat: 51.45,
          lon: -2.58,
          operator: 'City Council',
          address: '1 College Green, BS1 5TR',
          website: 'https://library.example.org/',
          hours: 'Mo-Fr 09:00-17:00; Su off',
          wheelchair: 'yes',
        },
      ]),
    )

    const { user } = renderPage(
      <ListingsMap webSlug="bristol" items={ITEMS} categories={[]} />,
    )
    await user.click(
      await screen.findByRole('checkbox', { name: 'Community spaces' }),
    )
    await user.click(screen.getByRole('button', { name: 'Central Library' }))

    expect(
      await screen.findByText('Library · Run by City Council'),
    ).toBeInTheDocument()
    expect(screen.getByText('1 College Green, BS1 5TR')).toBeInTheDocument()
    expect(screen.getByText('Mon–Fri: 9am–5pm')).toBeInTheDocument()
    expect(screen.getByText('Sun: closed')).toBeInTheDocument()
    expect(screen.getByText('Wheelchair accessible')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Website' })).toHaveAttribute(
      'href',
      'https://library.example.org/',
    )
    expect(screen.getByRole('link', { name: 'Directions' })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/dir/?api=1&destination=51.45,-2.58',
    )
  })

  it('fetches and draws cycle paths only once a visitor asks for them', async () => {
    const cyclePaths = recordRequests({
      data: [
        [
          [51.45, -2.58],
          [51.46, -2.59],
        ],
      ],
    })
    server.use(
      stubNearbyPlaces([], { hasCyclePaths: true }),
      http.get('/api/webs/:slug/cycle-paths', cyclePaths.resolver),
    )

    const { container, user } = renderPage(
      <ListingsMap webSlug="bristol" items={ITEMS} categories={[]} />,
    )
    const drawn = () => container.querySelector('.cycle-paths')
    const checkbox = await screen.findByRole('checkbox', {
      name: 'Cycle paths',
    })
    expect(cyclePaths.calls).toHaveLength(0)

    await user.click(checkbox)
    await expect.poll(drawn).not.toBeNull()

    await user.click(checkbox)
    expect(drawn()).toBeNull()
  })

  it('offers no layers when nothing is known nearby', async () => {
    renderPage(<ListingsMap webSlug="bristol" items={ITEMS} categories={[]} />)

    await screen.findByRole('button', { name: 'Zoom in' })
    expect(
      screen.queryByRole('button', { name: 'Also show' }),
    ).not.toBeInTheDocument()
  })
})
