import { describe, expect, it } from 'vitest'
import { listingPageTitle } from '../pageTitle'

describe('listingPageTitle', () => {
  it('says where the listing is', () => {
    expect(listingPageTitle('Abbey People ', 'Cambridge')).toBe(
      'Abbey People, Cambridge | Resilience Web',
    )
  })

  it('does not repeat a place the listing already names', () => {
    expect(listingPageTitle('Extinction Rebellion York', 'York')).toBe(
      'Extinction Rebellion York | Resilience Web',
    )
  })
})
