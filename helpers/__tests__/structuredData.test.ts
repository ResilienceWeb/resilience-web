import { present } from '@/test/present'
import { describe, expect, it } from 'vitest'
import {
  listingStructuredData,
  serializeStructuredData,
  siteStructuredData,
  webStructuredData,
} from '../structuredData'

/** The node of one type in a `@graph`, as plain data. */
function node(data: unknown, type: string): any {
  return (data as { '@graph': any[] })['@graph'].find(
    (n) => n['@type'] === type,
  )
}

describe('siteStructuredData', () => {
  it('describes Resilience Web CIC as an organisation', () => {
    expect(node(siteStructuredData(), 'Organization')).toEqual({
      '@type': 'Organization',
      '@id': 'https://www.resilienceweb.org.uk/#organization',
      name: 'Resilience Web',
      legalName: 'Resilience Web CIC',
      identifier: {
        '@type': 'PropertyValue',
        name: 'Companies House number',
        value: '15322382',
      },
      foundingDate: '2023-12-01',
      url: 'https://www.resilienceweb.org.uk',
      logo: 'https://www.resilienceweb.org.uk/apple-touch-icon.png',
      sameAs: [
        'https://www.facebook.com/resilienceweb',
        'https://instagram.com/resilienceweb',
        'https://www.linkedin.com/company/resilience-web',
        'https://find-and-update.company-information.service.gov.uk/company/15322382',
      ],
    })
  })

  it('describes the website as published by that organisation', () => {
    expect(node(siteStructuredData(), 'WebSite')).toMatchObject({
      url: 'https://www.resilienceweb.org.uk',
      publisher: { '@id': 'https://www.resilienceweb.org.uk/#organization' },
    })
  })
})

describe('webStructuredData', () => {
  const bristol = {
    slug: 'bristol',
    title: 'Bristol',
    published: true,
    location: {
      latitude: 51.45,
      longitude: -2.59,
      description: 'Bristol, England',
    },
  }

  it('describes the web as a collection page about its place', () => {
    expect(webStructuredData(bristol)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Bristol',
      url: 'https://bristol.resilienceweb.org.uk',
      about: {
        '@type': 'Place',
        name: 'Bristol, England',
        geo: {
          '@type': 'GeoCoordinates',
          latitude: 51.45,
          longitude: -2.59,
        },
      },
    })
  })

  it('says nothing about an unpublished web', () => {
    expect(webStructuredData({ ...bristol, published: false })).toBeNull()
  })

  it.each([
    { latitude: null, longitude: -2.59 },
    { latitude: 51.45, longitude: null },
  ])('leaves coordinates out unless both are known', (coordinates) => {
    const data = webStructuredData({
      ...bristol,
      location: { ...bristol.location, ...coordinates },
    })

    expect(data?.about).toEqual({ '@type': 'Place', name: 'Bristol, England' })
  })

  it('keeps coordinates of zero', () => {
    const data = webStructuredData({
      ...bristol,
      location: { ...bristol.location, longitude: 0 },
    })

    expect(data?.about).toHaveProperty('geo.longitude', 0)
  })

  it('names the place after the web when it has no location', () => {
    const data = webStructuredData({ ...bristol, location: null })

    expect(data?.about).toEqual({ '@type': 'Place', name: 'Bristol' })
  })
})

describe('listingStructuredData', () => {
  const bristol = { slug: 'bristol', title: 'Bristol', published: true }
  const bath = { slug: 'bath', title: 'Bath', published: true }

  const foodHub = {
    slug: 'food-hub',
    canonicalUrl: 'https://bristol.resilienceweb.org.uk/food-hub',
    title: 'Food Hub',
    description: '<p>We share food.</p>',
    website: 'https://foodhub.org.uk',
    image: 'https://images.example.org/hub.webp',
    email: 'hello@foodhub.org.uk',
    inactive: false,
    pending: false,
    socials: [{ url: 'https://instagram.com/foodhub' }],
    location: {
      latitude: 51.46,
      longitude: -2.58,
      description: '1 High Street, Bristol',
    },
    category: { label: 'Food' },
    tags: [{ label: 'Volunteering' }, { label: 'Free' }],
    reachableWebs: [
      {
        title: 'Bristol',
        location: {
          latitude: 51.45,
          longitude: -2.59,
          description: 'Bristol, England',
        },
      },
      { title: 'Bath', location: null },
    ],
  }

  type Overrides = Partial<Parameters<typeof listingStructuredData>[0]>

  const organization = (overrides: Overrides = {}) =>
    node(
      listingStructuredData({ ...foodHub, ...overrides }, bristol),
      'Organization',
    )

  it('describes the listing under one identity, taken from its canonical page', () => {
    expect(organization()).toEqual({
      '@type': 'Organization',
      '@id': 'https://bristol.resilienceweb.org.uk/food-hub#organization',
      mainEntityOfPage: 'https://bristol.resilienceweb.org.uk/food-hub',
      url: 'https://foodhub.org.uk',
      name: 'Food Hub',
      description: 'We share food.',
      image: 'https://images.example.org/hub.webp',
      sameAs: ['https://foodhub.org.uk', 'https://instagram.com/foodhub'],
      location: {
        '@type': 'Place',
        name: '1 High Street, Bristol',
        geo: { '@type': 'GeoCoordinates', latitude: 51.46, longitude: -2.58 },
      },
      areaServed: [
        {
          '@type': 'Place',
          name: 'Bristol, England',
          geo: { '@type': 'GeoCoordinates', latitude: 51.45, longitude: -2.59 },
        },
        { '@type': 'Place', name: 'Bath' },
      ],
      keywords: ['Food', 'Volunteering', 'Free'],
    })
  })

  it('keeps the same identity on a non-canonical placement page', () => {
    const data = listingStructuredData(
      { ...foodHub, slug: 'hub-in-bath' },
      bath,
    )

    expect(node(data, 'Organization')['@id']).toBe(
      'https://bristol.resilienceweb.org.uk/food-hub#organization',
    )
  })

  it('breadcrumbs back to the web the visitor is on, not the canonical one', () => {
    const data = listingStructuredData(
      { ...foodHub, slug: 'hub-in-bath' },
      bath,
    )

    expect(node(data, 'BreadcrumbList').itemListElement).toEqual([
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Bath',
        item: 'https://bath.resilienceweb.org.uk',
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Food Hub',
        item: 'https://bath.resilienceweb.org.uk/hub-in-bath',
      },
    ])
  })

  it.each([null, '', '  '])(
    'stands the canonical page in for a missing website (%j)',
    (website) => {
      const result = organization({ website })

      expect(result.url).toBe('https://bristol.resilienceweb.org.uk/food-hub')
      expect(result.sameAs).toEqual(['https://instagram.com/foodhub'])
    },
  )

  it('makes an address typed without a scheme absolute', () => {
    const result = organization({
      website: 'www.foodhub.org.uk',
      socials: [{ url: ' instagram.com/foodhub ' }],
    })

    expect(result.url).toBe('https://www.foodhub.org.uk')
    expect(result.sameAs).toEqual([
      'https://www.foodhub.org.uk',
      'https://instagram.com/foodhub',
    ])
  })

  it('tidies an address with leading slashes or spaces in its path', () => {
    const result = organization({
      website: '//foodhub.org.uk',
      socials: [{ url: 'facebook.com/Food Hub' }],
    })

    expect(result.sameAs).toEqual([
      'https://foodhub.org.uk',
      'https://facebook.com/Food%20Hub',
    ])
  })

  it('keeps words apart where blocks meet', () => {
    const result = organization({
      description:
        '<ul><li>Seeds<ul><li>Soil</li></ul></li></ul><pre>Tools</pre>Water<hr>Sun',
    })

    expect(result.description).toBe('Seeds Soil Tools Water Sun')
  })

  it('leaves out social entries that are not web addresses', () => {
    const result = organization({
      website: null,
      socials: ['', '@foodhub', '@food.hub', 'e.g.', 'ask in the shop'].map(
        (url) => ({ url }),
      ),
    })

    expect(result).not.toHaveProperty('sameAs')
  })

  it.each([
    ['has no location', null],
    [
      'is marked as having no physical location',
      { ...foodHub.location, noPhysicalLocation: true },
    ],
    ['has no latitude', { ...foodHub.location, latitude: null }],
    ['has no longitude', { ...foodHub.location, longitude: null }],
  ])('gives only areas served when the listing %s', (_, location) => {
    const result = organization({ location })

    expect(result).not.toHaveProperty('location')
    expect(result.areaServed).toHaveLength(2)
  })

  it('never claims the image as a logo, nor publishes the email address', () => {
    const result = organization()

    expect(result).not.toHaveProperty('logo')
    expect(result).not.toHaveProperty('email')
    expect(JSON.stringify(result)).not.toContain('hello@foodhub.org.uk')
  })

  it.each(['hello@foodhub.org.uk', 'mailto:hello@foodhub.org.uk'])(
    'never publishes an email address typed as a web address (%j)',
    (address) => {
      const result = organization({
        website: address,
        socials: [{ url: address }],
      })

      expect(result.url).toBe('https://bristol.resilienceweb.org.uk/food-hub')
      expect(result).not.toHaveProperty('sameAs')
      expect(JSON.stringify(result)).not.toContain('hello@')
    },
  )

  it('leaves out an image and description the listing does not have', () => {
    const result = organization({ image: null, description: null })

    expect(result).not.toHaveProperty('image')
    expect(result).not.toHaveProperty('description')
  })

  it('gives the whole description as plain text', () => {
    const long = 'and share it with neighbours '.repeat(20).trim()

    const result = organization({
      description: `<h2>Food &amp; friends</h2><p>We grow<br />food&nbsp;&lt;locally&gt;, <strong>weekly</strong>.</p><ul><li>&quot;Free&quot;</li><li>Open</li></ul><p>${long}</p><script>alert(1)</script>`,
    })

    expect(result.description).toBe(
      `Food & friends We grow food <locally>, weekly. "Free" Open ${long}`,
    )
  })

  it.each([{ inactive: true }, { pending: true }])(
    'says nothing about a listing that is %o',
    (state) => {
      expect(
        listingStructuredData({ ...foodHub, ...state }, bristol),
      ).toBeNull()
    },
  )

  it('says nothing about a listing page in an unpublished web', () => {
    expect(
      listingStructuredData(foodHub, { ...bristol, published: false }),
    ).toBeNull()
  })
})

describe('serializeStructuredData', () => {
  it('cannot be used to close the script tag it is written into', () => {
    const data = present(
      webStructuredData({
        slug: 'bristol',
        title: '</script><script>alert(1)</script>',
        published: true,
      }),
    )

    const serialized = serializeStructuredData(data)

    expect(serialized).not.toContain('<')
    expect(JSON.parse(serialized)).toEqual(data)
  })
})
