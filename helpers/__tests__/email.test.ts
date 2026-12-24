import { createElement } from 'react'
import { present } from '@/test/present'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { sendEmail, sendMultipleEmails } from '../email'

const resendSend = vi.fn().mockResolvedValue({ data: { id: '1' }, error: null })
const resendBatchSend = vi
  .fn()
  .mockResolvedValue({ data: { data: [] }, error: null })
const sendMail = vi.fn().mockResolvedValue({})

vi.mock('../resend', () => ({
  getResend: () => ({
    emails: { send: resendSend },
    batch: { send: resendBatchSend },
  }),
}))
vi.mock('nodemailer', () => ({ createTransport: () => ({ sendMail }) }))

const automatedHeaders = {
  'Auto-Submitted': 'auto-generated',
  'X-Auto-Response-Suppress': 'All',
}

const send = () =>
  sendEmail({
    to: 'hello@example.org',
    subject: 'A listing was created',
    email: createElement('p', null, 'Hello'),
  })

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe('sendEmail', () => {
  it('marks email sent through Resend as auto-generated', async () => {
    vi.stubEnv('NODE_ENV', 'production')

    await send()

    expect(resendSend).toHaveBeenCalledWith(
      expect.objectContaining({ headers: automatedHeaders }),
    )
  })

  it('marks email sent to the local mail server as auto-generated', async () => {
    vi.stubEnv('NODE_ENV', 'development')

    await send()

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ headers: automatedHeaders }),
    )
  })
})

const recipients = (count: number) =>
  Array.from({ length: count }, (_, i) => `editor${i}@example.org`)

const sendToMany = (toEmails: string[]) =>
  sendMultipleEmails({
    toEmails,
    subject: 'New listing edit proposed',
    email: createElement('p', null, 'Hello'),
  })

describe('sendMultipleEmails', () => {
  it('sends every recipient their own email in one Resend batch', async () => {
    vi.stubEnv('NODE_ENV', 'production')

    await sendToMany(recipients(3))

    expect(resendSend).not.toHaveBeenCalled()
    expect(resendBatchSend).toHaveBeenCalledTimes(1)
    const [batch] = present(resendBatchSend.mock.calls[0])
    expect(batch.map((email: { to: string }) => email.to)).toEqual(
      recipients(3),
    )
    expect(batch[0]).toEqual(
      expect.objectContaining({
        subject: 'New listing edit proposed',
        html: expect.stringContaining('Hello'),
        headers: automatedHeaders,
      }),
    )
  })

  it('splits more than 100 recipients across batches', async () => {
    vi.stubEnv('NODE_ENV', 'production')

    await sendToMany(recipients(250))

    expect(resendBatchSend.mock.calls.map(([batch]) => batch.length)).toEqual([
      100, 100, 50,
    ])
  })

  it('sends nothing when there are no recipients', async () => {
    vi.stubEnv('NODE_ENV', 'production')

    await sendToMany([])

    expect(resendBatchSend).not.toHaveBeenCalled()
  })

  it('sends each recipient to the local mail server in development', async () => {
    vi.stubEnv('NODE_ENV', 'development')

    await sendToMany(recipients(2))

    expect(resendBatchSend).not.toHaveBeenCalled()
    expect(sendMail.mock.calls.map(([mail]) => mail.to)).toEqual(recipients(2))
  })
})
