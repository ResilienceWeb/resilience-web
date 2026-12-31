import type { ReactElement } from 'react'
import { render } from 'react-email'
import { createTransport } from 'nodemailer'
import { getResend } from './resend'

const sentFrom = 'Resilience Web <noreply@resilienceweb.org.uk>'

// Resend's batch endpoint accepts at most 100 emails per call.
const RESEND_BATCH_LIMIT = 100

// Ask receiving servers not to send out-of-office and vacation replies.
// Auto-Submitted is RFC 3834; X-Auto-Response-Suppress is Exchange's equivalent.
const AUTOMATED_MAIL_HEADERS = {
  'Auto-Submitted': 'auto-generated',
  'X-Auto-Response-Suppress': 'All',
}

type RenderedEmail = {
  to: string
  subject: string
  html: string
  text: string
  replyTo?: string
}

const renderEmail = async (email: ReactElement) => ({
  html: await render(email),
  text: await render(email, { plainText: true }),
})

const sendToLocalMailServer = async (emails: RenderedEmail[]) => {
  const transport = createTransport({
    host: process.env.EMAIL_SERVER_HOST,
    port: Number(process.env.EMAIL_SERVER_PORT),
    auth: {
      user: process.env.EMAIL_SERVER_USER,
      pass: process.env.EMAIL_SERVER_PASSWORD,
    },
  })

  await Promise.all(
    emails.map((email) =>
      transport.sendMail({
        ...email,
        from: process.env.EMAIL_FROM,
        headers: AUTOMATED_MAIL_HEADERS,
      }),
    ),
  )
}

export const sendEmail = async ({
  to,
  subject,
  email,
  replyTo,
}: {
  to: string
  subject: string
  email: ReactElement
  replyTo?: string
}) => {
  const rendered = {
    to,
    subject,
    replyTo: replyTo ?? process.env.EMAIL_FROM,
    ...(await renderEmail(email)),
  }

  if (process.env.NODE_ENV === 'development') {
    await sendToLocalMailServer([rendered])
    return
  }

  await getResend().emails.send({
    ...rendered,
    from: sentFrom,
    headers: AUTOMATED_MAIL_HEADERS,
  })
}

export const sendMultipleEmails = async ({
  toEmails,
  subject,
  email,
  replyTo,
  throwOnError = false,
}: {
  toEmails: string[]
  subject: string
  email: ReactElement
  replyTo?: string
  /** Resend returns failures rather than throwing, so they're ignored by default. */
  throwOnError?: boolean
}) => {
  if (toEmails.length === 0) return

  const content = await renderEmail(email)
  const emails = toEmails.map((to) => ({
    to,
    subject,
    replyTo: replyTo ?? process.env.EMAIL_FROM,
    ...content,
  }))

  if (process.env.NODE_ENV === 'development') {
    await sendToLocalMailServer(emails)
    return
  }

  for (let i = 0; i < emails.length; i += RESEND_BATCH_LIMIT) {
    const { error } = await getResend().batch.send(
      emails.slice(i, i + RESEND_BATCH_LIMIT).map((rendered) => ({
        ...rendered,
        from: sentFrom,
        headers: AUTOMATED_MAIL_HEADERS,
      })),
    )
    if (throwOnError && error) {
      throw new Error(`Resend could not send the emails: ${error.message}`)
    }
  }
}
