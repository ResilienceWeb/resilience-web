import { describe, expect, it } from 'vitest'
import { parseListingForm } from '../parse'

const form = (fields: Record<string, string | File> = {}) => {
  const data = new FormData()
  data.set('title', 'Food Hub')
  data.set('slug', 'food-hub')
  data.set('description', '<p>A food hub</p>')
  data.set('email', '')
  data.set('website', '')
  Object.entries(fields).forEach(([key, value]) => data.set(key, value))
  return data
}

describe('parseListingForm', () => {
  it('reads tag ids sent comma-separated or as JSON', () => {
    expect(parseListingForm(form({ tags: '3,7' })).data?.tags).toEqual([3, 7])
    expect(parseListingForm(form({ tags: '[3,7]' })).data?.tags).toEqual([3, 7])
  })

  // The hooks append form values as they are, so FormData stringifies an
  // unset one.
  it("treats 'undefined', 'null' and '' as not sent", () => {
    const { data } = parseListingForm(
      form({ relations: 'undefined', category: 'null', latitude: '' }),
    )

    expect(data?.relations).toEqual([])
    expect(data?.category).toBeUndefined()
    expect(data?.latitude).toBeUndefined()
  })

  it("keeps 'null' as the request to remove the image", () => {
    expect(parseListingForm(form({ image: 'null' })).data?.image).toBeNull()
    expect(
      parseListingForm(form({ image: 'undefined' })).data?.image,
    ).toBeUndefined()
  })

  it('reads a location sent as separate fields', () => {
    const { data } = parseListingForm(
      form({
        latitude: '51.45',
        longitude: '-2.58',
        locationDescription: 'Bristol',
      }),
    )

    expect(data).toMatchObject({
      latitude: 51.45,
      longitude: -2.58,
      locationDescription: 'Bristol',
    })
  })

  it('sanitises the description', () => {
    const { data } = parseListingForm(
      form({ description: '<p>Hi</p><script>alert(1)</script>' }),
    )

    expect(data?.description).toBe('<p>Hi</p>')
  })

  it('turns away a flag that is neither true nor false', async () => {
    const { error } = parseListingForm(form({ seekingVolunteers: 'yes' }))

    expect(error?.status).toBe(400)
    expect(await error?.json()).toHaveProperty('fields.seekingVolunteers')
  })

  it('turns away a slug the form would not allow', async () => {
    const { error } = parseListingForm(form({ slug: 'Food Hub' }))

    expect(await error?.json()).toHaveProperty('fields.slug', [
      'Only lowercase letters, numbers, and hyphens are allowed',
    ])
  })
})
