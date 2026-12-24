import { z } from 'zod'

export const PLATFORM_TEAM_EMAIL = 'info@resilienceweb.org.uk'

export const DETAILS_MAX_LENGTH = 1000
export const NOTE_MAX_LENGTH = 1000
export const REPORTER_EMAIL_RETENTION_DAYS = 90
export const OPEN_TOO_LONG_DAYS = 14

export const REPORT_REASONS = [
  {
    value: 'WRONG',
    label: 'Wrong or out of date',
    description: 'Details like the website, email or location are wrong',
  },
  {
    value: 'NO_LONGER_RUNNING',
    label: 'No longer running',
    description: 'The group has closed or stopped meeting',
  },
  {
    value: 'DOES_NOT_BELONG',
    label: "Doesn't belong on this web",
    description: 'Off-topic, not local, or a commercial business',
  },
  {
    value: 'INAPPROPRIATE',
    label: 'Inappropriate or harmful',
    description: 'Offensive, hateful, misleading, spam or a scam',
  },
  {
    value: 'REMOVAL_REQUEST',
    label: "Remove my organisation's listing",
    description: 'You speak for the organisation and want its listing removed',
  },
  {
    value: 'OTHER',
    label: 'Something else',
    description: "Tell the team what's wrong",
  },
] as const

export type ReportReason = (typeof REPORT_REASONS)[number]['value']

const REASON_VALUES = REPORT_REASONS.map((r) => r.value) as [
  ReportReason,
  ...ReportReason[],
]

export const reasonLabel = (reason: string) =>
  REPORT_REASONS.find((r) => r.value === reason)?.label ?? reason

/** The rules both the report form and the API hold a report to. */
export const reportSchema = z
  .object({
    reason: z.enum(REASON_VALUES, { error: 'Choose a reason' }),
    details: z
      .string()
      .trim()
      .max(DETAILS_MAX_LENGTH, {
        error: `Keep it under ${DETAILS_MAX_LENGTH} characters`,
      })
      .optional()
      .default(''),
    email: z
      .union([z.email({ error: 'Please enter a valid email' }), z.literal('')])
      .optional()
      .default(''),
  })
  .superRefine((report, ctx) => {
    if (report.reason === 'OTHER' && !report.details) {
      ctx.addIssue({
        code: 'custom',
        path: ['details'],
        message: "Tell the team what's wrong",
      })
    }
    // The team has to check the person speaks for the organisation, and reply
    if (report.reason === 'REMOVAL_REQUEST' && !report.email) {
      ctx.addIssue({
        code: 'custom',
        path: ['email'],
        message: 'An email is needed so the team can confirm and reply',
      })
    }
  })

export type ReportInput = z.input<typeof reportSchema>

/**
 * Who hears about a new report. The platform team also gets the ones that are
 * urgent or need checking, and any that would otherwise reach nobody.
 */
export function reportRecipients({
  reason,
  teamEmails,
  deletionScheduled,
}: {
  reason: ReportReason
  teamEmails: string[]
  deletionScheduled: boolean
}) {
  const team = deletionScheduled ? [] : teamEmails
  const platform =
    team.length === 0 ||
    reason === 'REMOVAL_REQUEST' ||
    reason === 'INAPPROPRIATE'
  return { team, platform }
}

/** A dismissal with no note has nothing to tell the reporter. */
export const shouldTellReporter = ({
  status,
  reporterEmail,
  closingNote,
}: {
  status: string
  reporterEmail: string | null
  closingNote: string | null
}) => Boolean(reporterEmail) && (status === 'RESOLVED' || Boolean(closingNote))
