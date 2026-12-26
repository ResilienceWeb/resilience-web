'use client'

import { useEffect } from 'react'
import {
  useForm,
  FormProvider,
  useFormContext,
  useWatch,
} from 'react-hook-form'
import dynamic from 'next/dynamic'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import * as z from 'zod'
import { scrollToFormError } from '@helpers/scrollToFormError'
import ImageUpload from '@components/admin/listing-form/ImageUpload'
import Faq from '@components/faq'
import RichTextEditor from '@components/rich-text-editor'
import { Button } from '@components/ui/button'
import { Checkbox } from '@components/ui/checkbox'
import {
  FormField,
  FormItem,
  FormLabel,
  FormDescription,
  FormMessage,
  FormControl,
} from '@components/ui/form'
import { Input } from '@components/ui/input'
import {
  MultiSelect,
  type MultiSelectOption,
} from '@components/ui/multi-select'
import { Spinner } from '@components/ui/spinner'
import useUpdateWeb from '@hooks/webs/useUpdateWeb'
import useWeb from '@hooks/webs/useWeb'
import useWebs from '@hooks/webs/useWebs'
import { useAppContext } from '@store/hooks'

const SetLocationMap = dynamic(
  () => import('@components/admin/set-location-map'),
  {
    ssr: false,
    loading: () => <div className="pt-5 text-center">Loading…</div>,
  },
)

const faqs = [
  {
    question: 'How do I publish my web?',
    answer:
      'We review each web before it goes live, so publishing is not automatic. When your web has at least 10 listings with complete information and images, a cover image and a contact email, get in touch at info@resilienceweb.org.uk and we will review and publish it for you.',
  },
  {
    question: 'Can I change the web address (e.g. york.resilienceweb.org.uk)?',
    answer:
      'Not from the dashboard. If you need to change it, get in touch at info@resilienceweb.org.uk and we can do it for you.',
  },
  {
    question: 'Where is the image used?',
    answer:
      'The image is displayed on the card for your web on the resilienceweb.org.uk homepage, so choose a picture that represents your community well.',
  },
  {
    question: 'Why can other team members not see this page?',
    answer:
      'Web Settings is only accessible to web owners. Editors can manage listings, categories and tags, but cannot change web-level settings.',
  },
]

const webSettingsSchema = z.object({
  title: z.string().min(1, { error: 'Title is required' }),
  published: z.boolean(),
  description: z.string(),
  contactEmail: z
    .email({ error: 'Please enter a valid email' })
    .or(z.literal('')),
  image: z.any().nullable(),
  relatedWebs: z.array(
    z.object({ value: z.union([z.string(), z.number()]), label: z.string() }),
  ),
  location: z
    .object({
      latitude: z.number(),
      longitude: z.number(),
      description: z.string(),
    })
    .nullable()
    .optional(),
})

type WebSettingsForm = z.infer<typeof webSettingsSchema>

const EMPTY_RELATED_WEBS: MultiSelectOption[] = []

function WebsSelect({
  selectedWebSlug,
}: {
  selectedWebSlug: string | undefined
}) {
  const { webs, isPending } = useWebs()
  const { control, setValue } = useFormContext<WebSettingsForm>()

  // useWatch, not watch(): the React Compiler caches watch('relatedWebs') on
  // the stable `watch` reference, so the selection would never re-render.
  const currentWebs =
    useWatch({ control, name: 'relatedWebs' }) ?? EMPTY_RELATED_WEBS

  const options: MultiSelectOption[] =
    webs
      ?.filter((web) => web.slug !== selectedWebSlug)
      .map((web) => ({
        value: web.id,
        label: web.title,
      })) || []

  const handleChange = (newValue: MultiSelectOption[]) => {
    setValue('relatedWebs', newValue, { shouldDirty: true })
  }

  if (isPending) return <Spinner />

  return (
    <FormField
      control={control}
      name="relatedWebs"
      render={() => (
        <FormItem>
          <FormLabel className="font-semibold">
            Related/neighbouring webs
          </FormLabel>
          <FormDescription className="mb-2">
            You can link to other webs that are related to this one. These will
            appear on the Web view as clickable items.
          </FormDescription>
          <div className="mb-6 max-w-md">
            <FormControl>
              <MultiSelect
                options={options}
                value={currentWebs}
                placeholder="Select related webs..."
                onChange={handleChange}
              />
            </FormControl>
          </div>
        </FormItem>
      )}
    />
  )
}

export default function WebSettingsPage() {
  const { selectedWebSlug } = useAppContext()
  const { web: webData, isPending: isLoadingWeb } = useWeb({
    webSlug: selectedWebSlug,
  })
  const { updateWeb, isPending, isSuccess, error } = useUpdateWeb()

  const methods = useForm<WebSettingsForm>({
    resolver: zodResolver(webSettingsSchema),
    defaultValues: {
      title: '',
      published: false,
      description: '',
      contactEmail: '',
      image: null,
      relatedWebs: [],
      location: null,
    },
  })

  const {
    handleSubmit,
    formState: { errors, isDirty },
    reset,
    setValue,
    control,
  } = methods

  useEffect(() => {
    if (webData) {
      const relatedWebs =
        webData.relations?.map((relation) => ({
          value: relation.id,
          label: relation.title,
        })) || []

      reset({
        title: webData.title || '',
        published: Boolean(webData.published),
        description: webData.description || '',
        contactEmail: webData.contactEmail || '',
        image: webData.image || null,
        relatedWebs,
      })
    }
  }, [webData, reset])

  useEffect(() => {
    if (isSuccess) {
      toast.success('Web updated successfully')
    }
  }, [isSuccess])

  useEffect(() => {
    if (error) {
      toast.error(`Unable to update web: ${error.message}`)
    }
  }, [error])

  const onSubmit = (data: WebSettingsForm) => {
    const dataToSubmit: any = {
      title: data.title,
      description: data.description,
      contactEmail: data.contactEmail,
      published: data.published,
      slug: webData?.slug,
      relatedWebIds: data.relatedWebs?.map((web) => web.value) || [],
    }

    if (typeof data.image !== 'string') {
      dataToSubmit.image = data.image
    }

    if (data.location) {
      dataToSubmit.latitude = data.location.latitude
      dataToSubmit.longitude = data.location.longitude
      dataToSubmit.locationDescription = data.location.description
    }

    updateWeb(dataToSubmit)
  }

  const isPublished = useWatch({ control, name: 'published' })
  const title = useWatch({ control, name: 'title' })
  const contactEmail = useWatch({ control, name: 'contactEmail' })

  if (isLoadingWeb) {
    return <Spinner />
  }

  return (
    <div className="flex flex-col gap-4 mb-8">
      <div>
        <h1 className="text-2xl font-bold">Web settings</h1>
        <p className="text-sm text-gray-600">
          This page is only accessible to web owners.
        </p>
        <div className="my-4 rounded-md bg-white p-4 shadow-md">
          <FormProvider {...methods}>
            <form onSubmit={handleSubmit(onSubmit, scrollToFormError)}>
              <div className="mb-6">
                <FormField
                  control={methods.control}
                  name="published"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start gap-2">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          disabled
                        />
                      </FormControl>
                      <FormLabel className="text-sm leading-none font-medium">
                        Published
                      </FormLabel>
                    </FormItem>
                  )}
                />
                {errors.published && (
                  <p className="mt-1 text-sm text-red-600">
                    {errors.published.message}
                  </p>
                )}
                {!isPublished && (
                  <p className="mt-2 text-sm text-gray-600">
                    We don't allow self-publishing webs yet. When your web is
                    ready to share with the world, please get in touch at{' '}
                    <a
                      href="mailto:info@resilienceweb.org.uk"
                      className="font-semibold hover:text-gray-700"
                    >
                      info@resilienceweb.org.uk
                    </a>{' '}
                    and we'll review and publish it for you. Please make sure
                    your web has at least 10 listings with complete information
                    and images, and that your web has a cover image uploaded
                    below. Also please fill out the contact email field below if
                    you haven't yet.
                  </p>
                )}
              </div>

              <div className="mb-6">
                <FormLabel className="font-semibold">Web Title</FormLabel>
                <FormDescription className="mb-2">
                  The title of your web (e.g. "York" or "Brighton & Hove")
                </FormDescription>
                <Input
                  name="title"
                  aria-invalid={Boolean(errors.title)}
                  value={title ?? ''}
                  onChange={(e) =>
                    setValue('title', e.target.value, { shouldDirty: true })
                  }
                  placeholder="Enter web title"
                  className="max-w-md"
                />
                {errors.title && (
                  <p className="mt-1 text-sm text-red-600">
                    {errors.title.message}
                  </p>
                )}
              </div>

              <div className="mb-6">
                <FormLabel className="font-semibold">Contact Email</FormLabel>
                <FormDescription className="mb-2">
                  This should be an email address where people can reach you
                  with questions or feedback. It will be publicly displayed on
                  your web.
                </FormDescription>
                <Input
                  name="contactEmail"
                  type="email"
                  aria-invalid={Boolean(errors.contactEmail)}
                  value={contactEmail ?? ''}
                  onChange={(e) =>
                    setValue('contactEmail', e.target.value, {
                      shouldDirty: true,
                    })
                  }
                  placeholder="e.g. contact@example.com"
                  className="max-w-md"
                />
                {errors.contactEmail && (
                  <p className="mt-1 text-sm text-red-600">
                    {errors.contactEmail.message}
                  </p>
                )}
              </div>

              <FormField
                control={methods.control}
                name="description"
                render={() => (
                  <FormItem>
                    <FormLabel className="font-semibold">Description</FormLabel>
                    <FormDescription>
                      A brief description of your web and its purpose. If you
                      represent a local group, feel free to include information
                      about it.
                    </FormDescription>
                    <FormControl>
                      <RichTextEditor name="description" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <ImageUpload
                name="image"
                helperText={`This should be a picture that best represents ${webData?.title}`}
              />

              <div>
                <FormLabel className="font-semibold">Location</FormLabel>
                <SetLocationMap
                  latitude={webData?.location?.latitude ?? undefined}
                  longitude={webData?.location?.longitude ?? undefined}
                  locationDescription={webData?.location?.description}
                />
              </div>

              <div className="mt-8">
                <WebsSelect selectedWebSlug={selectedWebSlug} />
              </div>

              <div className="mt-6 flex justify-end">
                <Button type="submit" disabled={!isDirty || isPending}>
                  {isPending ? 'Updating...' : 'Update'}
                </Button>
              </div>
            </form>
          </FormProvider>
        </div>

        <div className="mt-8 mb-8">
          <h3 className="mb-4 text-2xl font-bold">FAQs</h3>
          <Faq content={faqs} />
        </div>
      </div>
    </div>
  )
}
