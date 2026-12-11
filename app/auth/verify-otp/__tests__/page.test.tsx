import { server } from '@/test/msw/server'
import { renderPage } from '@/test/render'
import * as Sentry from '@sentry/nextjs'
import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import VerifyOTP from '../page.tsx'

const EMAIL = 'sam@example.com'
const SEND_OTP = '*/api/auth/email-otp/send-verification-otp'
const SIGN_IN_OTP = '*/api/auth/sign-in/email-otp'

describe('resending the sign-in code', () => {
  beforeEach(() => {
    // The sign-in page leaves the address here before sending the visitor on.
    sessionStorage.setItem('otp-email', EMAIL)
  })

  it('confirms the code was sent and stops a second resend', async () => {
    server.use(http.post(SEND_OTP, () => HttpResponse.json({ success: true })))
    const { user } = renderPage(<VerifyOTP />)

    await user.click(screen.getByRole('button', { name: 'Resend code' }))

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        `We've sent a new code to ${EMAIL}.`,
      ),
    )
    expect(screen.getByRole('button', { name: 'Code sent' })).toBeDisabled()
  })

  it('lets the visitor try again when the code could not be sent', async () => {
    server.use(
      http.post(SEND_OTP, () =>
        HttpResponse.json({ message: 'Mail server down' }, { status: 500 }),
      ),
    )
    const { user } = renderPage(<VerifyOTP />)

    await user.click(screen.getByRole('button', { name: 'Resend code' }))

    expect(
      await screen.findByText('Unable to send code. Please try again.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(screen.getByRole('button', { name: 'Resend code' })).toBeEnabled()
  })
})

describe('entering the sign-in code', () => {
  beforeEach(() => {
    sessionStorage.setItem('otp-email', EMAIL)
    vi.mocked(Sentry.captureException).mockClear()
  })

  it('asks the visitor to wait when they are rate limited, without reporting an error', async () => {
    server.use(
      http.post(SIGN_IN_OTP, () =>
        HttpResponse.json(
          { message: 'Too many requests. Please try again later.' },
          { status: 429 },
        ),
      ),
    )
    const { user } = renderPage(<VerifyOTP />)

    await user.keyboard('123456')

    expect(
      await screen.findByText('Too many requests. Please try again later.'),
    ).toBeInTheDocument()
    expect(vi.mocked(Sentry.captureException)).not.toHaveBeenCalled()
  })
})
