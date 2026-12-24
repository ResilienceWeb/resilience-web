import { z } from 'zod'

const url = z.url({ error: 'Please enter a valid URL (https://...)' })

export const socialItemSchema = z.object({ platform: z.string(), url })

export const actionItemSchema = z.object({ type: z.string(), url })

/** The rules both the forms and the API routes hold a listing to. */
export const listingFields = {
  title: z.string().min(1, { error: 'Title is required' }),
  description: z.string().min(1, { error: 'Description is required' }),
  email: z.email({ error: 'Please enter a valid email' }).or(z.literal('')),
  website: url.or(z.literal('')),
  slug: z
    .string()
    .min(1, { error: 'Slug is required' })
    .regex(/^[a-z0-9-]+$/, {
      error: 'Only lowercase letters, numbers, and hyphens are allowed',
    }),
}

const option = z.object({ value: z.number(), label: z.string() })

/** The propose and suggest-an-edit form anyone can fill in. */
export const listingFormSchema = z.object({
  id: z.number().nullable(),
  ...listingFields,
  category: z.coerce.number().nullable(),
  socials: z.array(socialItemSchema),
  actions: z.array(actionItemSchema),
  seekingVolunteers: z.boolean(),
  image: z.any(),
  tags: z.array(option),
  noPhysicalLocation: z.boolean(),
  location: z
    .object({
      latitude: z.number(),
      longitude: z.number(),
      description: z.string(),
    })
    .optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  locationDescription: z.string().optional(),
})

/** The admin form, which also sets what only editors may. */
export const adminListingFormSchema = listingFormSchema.extend({
  category: z.string().min(1, { error: 'Category is required' }),
  inactive: z.boolean(),
  relations: z.array(option),
})

/**
 * What the listing forms submit: the schema's fields plus the ones each form
 * adds. FormData turns whatever it is given into a string or a file.
 */
export type ListingFormData = { slug: string; [field: string]: unknown }
