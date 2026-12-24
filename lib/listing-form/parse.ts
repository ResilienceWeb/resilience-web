import { sanitizeRichText } from '@/lib/sanitize-rich-text'
import { z } from 'zod'
import { actionItemSchema, listingFields, socialItemSchema } from './schema'

// The hooks `append` form values as they are, so FormData stringifies them: an
// unset field arrives as '', 'null' or 'undefined'.
const blank = (value: unknown) =>
  value === '' || value === 'null' || value === 'undefined' ? undefined : value

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(blank, schema.optional())

const text = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => value ?? '', schema)

const id = z.coerce.number().int().positive()

const flag = optional(z.enum(['true', 'false']).transform((v) => v === 'true'))

const parseJson = (value: string) => {
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

// An array appended to FormData arrives as `1,2,3`; the edit hook sends JSON.
const idList = z.preprocess((value) => {
  const present = blank(value)
  if (present === undefined) return []
  if (typeof present !== 'string') return present
  return present.startsWith('[') ? parseJson(present) : present.split(',')
}, z.array(id))

const jsonList = <T extends z.ZodType>(item: T) =>
  z.preprocess((value) => {
    const present = blank(value)
    if (present === undefined) return []
    return typeof present === 'string' ? parseJson(present) : present
  }, z.array(item))

// 'null' is not blank here: it is how the forms ask for the image to be removed.
const image = z.preprocess(
  (value) =>
    value === '' || value === 'undefined'
      ? undefined
      : value === 'null'
        ? null
        : value,
  z
    .union([z.instanceof(File), z.string()])
    .nullable()
    .optional(),
)

const listingFormDataSchema = z.object({
  id: optional(id),
  listingId: optional(id),
  webId: optional(id),
  title: text(listingFields.title),
  description: text(listingFields.description).transform(sanitizeRichText),
  email: text(listingFields.email),
  website: text(listingFields.website),
  slug: text(listingFields.slug),
  category: optional(id),
  socials: jsonList(socialItemSchema),
  actions: jsonList(actionItemSchema),
  tags: idList,
  removedTags: idList,
  relations: idList,
  removedRelations: idList,
  seekingVolunteers: flag,
  inactive: flag,
  pending: flag,
  noPhysicalLocation: flag,
  removeLocation: flag,
  isApprovingProposedListing: flag,
  featured: optional(z.coerce.date()),
  latitude: optional(z.coerce.number()),
  longitude: optional(z.coerce.number()),
  locationDescription: optional(z.string()),
  image,
})

export type ListingFormData = z.infer<typeof listingFormDataSchema>

/**
 * Reads a listing form as the create, update and suggest-an-edit routes
 * receive it, holding it to the same rules as the forms. Anything malformed
 * comes back as a 400 to return instead of failing later in Prisma.
 */
export function parseListingForm(
  formData: FormData,
):
  { data: ListingFormData; error?: never } | { data?: never; error: Response } {
  const result = listingFormDataSchema.safeParse(Object.fromEntries(formData))
  if (result.success) return { data: result.data }

  return {
    error: Response.json(
      {
        error: 'Some of the listing details are invalid.',
        fields: z.flattenError(result.error).fieldErrors,
      },
      { status: 400 },
    ),
  }
}
