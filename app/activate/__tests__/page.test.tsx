import { server } from '@/test/msw/server'
import { router } from '@/test/next-navigation'
import { renderPage } from '@/test/render'
import { waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expect, it, vi } from 'vitest'
import ActivatePage from '../page.tsx'

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams({ email: 'sam@example.com' }),
}))

it("forgets the details of someone else's abandoned signup", async () => {
  sessionStorage.setItem('otp-name', 'Alex')
  sessionStorage.setItem('otp-referral-source', 'A friend')
  sessionStorage.setItem('otp-newsletter', 'true')
  server.use(
    http.post('*/api/auth/email-otp/send-verification-otp', () =>
      HttpResponse.json({ success: true }),
    ),
  )

  renderPage(<ActivatePage />)

  await waitFor(() => expect(router.push).toHaveBeenCalled())
  expect({ ...sessionStorage }).toEqual({ 'otp-email': 'sam@example.com' })
})
