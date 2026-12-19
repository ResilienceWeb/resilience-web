'use client'

import { useForm, useWatch } from 'react-hook-form'
import Link from 'next/link'
import { zodResolver } from '@hookform/resolvers/zod'
import { ReCaptchaProvider, useReCaptcha } from 'next-recaptcha-v3'
import { toast } from 'sonner'
import { apiFetch } from '@helpers/api'
import {
  PLATFORM_TEAM_EMAIL,
  REPORT_REASONS,
  reportSchema,
  type ReportInput,
} from '@helpers/listingReports'
import { Button } from '@components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@components/ui/dialog'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@components/ui/form'
import { Input } from '@components/ui/input'
import { Textarea } from '@components/ui/textarea'

type Props = {
  webSlug: string
  listingSlug: string
  listingTitle: string
  editUrl: string
  onClose: () => void
}

const ReportListingForm = ({
  webSlug,
  listingSlug,
  listingTitle,
  editUrl,
  onClose,
}: Props) => {
  const { executeRecaptcha } = useReCaptcha()
  const form = useForm<ReportInput>({
    resolver: zodResolver(reportSchema),
    defaultValues: { reason: undefined, details: '', email: '' },
  })
  const reason = useWatch({ control: form.control, name: 'reason' })

  const onSubmit = async (data: ReportInput) => {
    // A blocked or slow script leaves no token; the server says what to do then
    const recaptchaToken = await executeRecaptcha('listing_report').catch(
      () => null,
    )
    try {
      await apiFetch(`/api/webs/${webSlug}/reports`, {
        method: 'POST',
        json: { ...data, listing: listingSlug, recaptchaToken },
      })
      toast.success('Report sent', {
        description: "Thank you. The web's team will look into it.",
      })
      onClose()
    } catch (error) {
      toast.error("Couldn't send your report", {
        description:
          error instanceof Error && error.message
            ? error.message
            : `Please try again, or email ${PLATFORM_TEAM_EMAIL}.`,
      })
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Report {listingTitle}</DialogTitle>
          <DialogDescription>
            Tell this web's team what's wrong with the listing. Nothing changes
            until they've looked into it.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-5"
            noValidate
          >
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <fieldset className="flex flex-col gap-2">
                    <legend className="mb-2 text-sm font-semibold">
                      What's wrong?
                    </legend>
                    {REPORT_REASONS.map((option) => (
                      <label
                        key={option.value}
                        htmlFor={`reason-${option.value}`}
                        className="grid cursor-pointer grid-cols-[auto_1fr] items-start gap-x-3 rounded-md border p-3 text-sm has-checked:border-gray-900 has-checked:bg-gray-50"
                      >
                        <input
                          id={`reason-${option.value}`}
                          type="radio"
                          name={field.name}
                          value={option.value}
                          checked={field.value === option.value}
                          onChange={() => field.onChange(option.value)}
                          onBlur={field.onBlur}
                          className="mt-1"
                        />
                        <span className="font-medium">{option.label}</span>
                        <span className="text-muted-foreground col-start-2">
                          {option.description}
                        </span>
                      </label>
                    ))}
                  </fieldset>
                  <FormMessage />
                </FormItem>
              )}
            />

            {reason === 'WRONG' && (
              <p className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
                Know the right details? You can suggest them yourself with{' '}
                <Link href={editUrl} className="font-semibold underline">
                  Edit listing
                </Link>
                .
              </p>
            )}

            {reason === 'DOES_NOT_BELONG' && (
              <p className="text-muted-foreground text-sm">
                Listings are judged against the{' '}
                <Link
                  href="/community-contribution-policy"
                  className="underline"
                  target="_blank"
                >
                  Community Contribution Policy
                </Link>
                .
              </p>
            )}

            <FormField
              control={form.control}
              name="details"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="font-semibold">
                    Details{reason === 'OTHER' ? '' : ' (optional)'}
                  </FormLabel>
                  <FormControl>
                    <Textarea {...field} className="h-28" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="font-semibold">
                    Your email
                    {reason === 'REMOVAL_REQUEST' ? '' : ' (optional)'}
                  </FormLabel>
                  <FormControl>
                    <Input {...field} type="email" />
                  </FormControl>
                  <FormDescription>
                    {reason === 'REMOVAL_REQUEST'
                      ? 'The team will use it to check you speak for the organisation, and to reply.'
                      : "Leave it if you'd like to hear back when the team has dealt with this."}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end">
              <Button type="submit" disabled={form.formState.isSubmitting}>
                Send report
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

const ReportListingDialog = (props: Props) => (
  <ReCaptchaProvider>
    <ReportListingForm {...props} />
  </ReCaptchaProvider>
)

export default ReportListingDialog
