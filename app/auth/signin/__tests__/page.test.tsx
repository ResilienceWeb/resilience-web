import { server } from '@/test/msw/server'
import { router } from '@/test/next-navigation'
import { renderPage } from '@/test/render'
import * as Sentry from '@sentry/nextjs'
import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SignIn from '../page.tsx'

const SEND_OTP = '*/api/auth/email-otp/send-verification-otp'

describe('signing in', () => {
  beforeEach(() => {
    vi.mocked(Sentry.captureException).mockClear()
  })

  it('tells the visitor their email address is invalid, without reporting an error', async () => {
    server.use(
      http.post(SEND_OTP, () =>
        HttpResponse.json(
          { code: 'INVALID_EMAIL', message: 'Invalid email' },
          { status: 400 },
        ),
      ),
    )
    const { user } = renderPage(<SignIn />)

    await user.type(screen.getByLabelText('Email'), 'sam@example')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Invalid email')).toBeInTheDocument()
    expect(vi.mocked(Sentry.captureException)).not.toHaveBeenCalled()
  })

  it("forgets the details of someone else's abandoned signup", async () => {
    sessionStorage.setItem('otp-name', 'Alex')
    sessionStorage.setItem('otp-referral-source', 'A friend')
    sessionStorage.setItem('otp-newsletter', 'true')
    server.use(http.post(SEND_OTP, () => HttpResponse.json({ success: true })))
    const { user } = renderPage(<SignIn />)

    await user.type(screen.getByLabelText('Email'), 'sam@example.com')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    await waitFor(() => expect(router.push).toHaveBeenCalled())
    expect({ ...sessionStorage }).toEqual({ 'otp-email': 'sam@example.com' })
  })

  it('reports a failure to send the code', async () => {
    server.use(
      http.post(SEND_OTP, () =>
        HttpResponse.json({ message: 'Mail server down' }, { status: 500 }),
      ),
    )
    const { user } = renderPage(<SignIn />)

    await user.type(screen.getByLabelText('Email'), 'sam@example.com')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Mail server down')).toBeInTheDocument()
    expect(vi.mocked(Sentry.captureException)).toHaveBeenCalled()
  })
})
