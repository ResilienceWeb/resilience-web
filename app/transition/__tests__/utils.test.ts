import { describe, expect, it } from 'vitest'
import { getRegionFromCountries } from '../utils'

describe('getRegionFromCountries', () => {
  it('uses the UK region when the API lists one', () => {
    expect(
      getRegionFromCountries('England: London &amp; SE | United Kingdom'),
    ).toBe('England: London & SE')
    expect(getRegionFromCountries('Scotland | Spain')).toBe('Scotland')
    expect(
      getRegionFromCountries(
        'Anguilla | England: London &amp; SE | United Kingdom',
      ),
    ).toBe('England: London & SE')
  })

  it('falls back to United Kingdom when there is no UK region', () => {
    expect(getRegionFromCountries('United Kingdom')).toBe('United Kingdom')
  })

  it('groups other countries by world region', () => {
    expect(getRegionFromCountries('France')).toBe('Europe')
    expect(getRegionFromCountries('United States')).toBe('North America')
    expect(getRegionFromCountries('Tanzania, United Republic of')).toBe(
      'Africa',
    )
  })

  it('puts unknown or missing countries in the rest of the world', () => {
    expect(getRegionFromCountries('')).toBe('Rest of the world')
    expect(getRegionFromCountries('Atlantis')).toBe('Rest of the world')
  })
})
