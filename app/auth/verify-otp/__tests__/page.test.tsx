import { recordRequests } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { router } from '@/test/next-navigation'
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

describe('finishing a signup', () => {
  const UPDATE_USER = '*/api/auth/update-user'

  beforeEach(() => {
    sessionStorage.clear()
    sessionStorage.setItem('otp-email', EMAIL)
    server.use(
      http.post(SIGN_IN_OTP, () =>
        HttpResponse.json({ token: 't', user: { email: EMAIL } }),
      ),
    )
  })

  it('saves the name and where they heard about us', async () => {
    sessionStorage.setItem('otp-name', 'Sam')
    sessionStorage.setItem('otp-referral-source', 'A friend at the food bank')
    const updated = recordRequests({ status: true })
    server.use(http.post(UPDATE_USER, updated.resolver))
    const { user } = renderPage(<VerifyOTP />)

    await user.keyboard('123456')

    await waitFor(() => expect(updated.calls).toHaveLength(1))
    expect(updated.calls[0]?.body).toEqual({
      name: 'Sam',
      referralSource: 'A friend at the food bank',
    })
    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/admin'))
    expect(sessionStorage.getItem('otp-referral-source')).toBeNull()
  })

  it('saves where they heard about us without a name', async () => {
    sessionStorage.setItem('otp-referral-source', 'Instagram')
    const updated = recordRequests({ status: true })
    server.use(http.post(UPDATE_USER, updated.resolver))
    const { user } = renderPage(<VerifyOTP />)

    await user.keyboard('123456')

    await waitFor(() => expect(updated.calls).toHaveLength(1))
    expect(updated.calls[0]?.body).toEqual({ referralSource: 'Instagram' })
  })

  it('leaves the account alone when nothing was given at signup', async () => {
    const updated = recordRequests({ status: true })
    server.use(http.post(UPDATE_USER, updated.resolver))
    const { user } = renderPage(<VerifyOTP />)

    await user.keyboard('123456')

    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/admin'))
    expect(updated.calls).toHaveLength(0)
  })
})
