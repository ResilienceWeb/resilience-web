import { server } from '@/test/msw/server'
import { renderPage } from '@/test/render'
import * as Sentry from '@sentry/nextjs'
import { screen } from '@testing-library/react'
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
