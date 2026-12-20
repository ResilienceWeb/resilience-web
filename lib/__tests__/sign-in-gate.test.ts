import { describe, expect, it } from 'vitest'
import { signInRedirect } from '../sign-in-gate'

const anonymous = new Headers()
const signedIn = (cookie: string) => new Headers({ cookie })

describe('signInRedirect', () => {
  it.each(['/edit/cambridge/food-hub', '/new-listing/cambridge'])(
    'sends a visitor with no session to sign in before %s',
    (pathname) => {
      expect(signInRedirect(pathname, anonymous)).toBe(
        `/auth/signin?redirectTo=${pathname}`,
      )
    },
  )

  it.each([
    'better-auth.session_token=abc',
    '__Secure-better-auth.session_token=abc',
    'theme=dark; __Secure-better-auth.session_token=abc',
  ])('leaves the session check to the page when %s is sent', (cookie) => {
    expect(
      signInRedirect('/edit/cambridge/food-hub', signedIn(cookie)),
    ).toBeNull()
  })

  it('ignores cookies that are not a session', () => {
    expect(
      signInRedirect('/edit/cambridge/food-hub', signedIn('theme=dark')),
    ).toBe('/auth/signin?redirectTo=/edit/cambridge/food-hub')
  })

  it.each(['/', '/cambridge', '/news/some-post', '/auth/signin', '/editorial'])(
    'lets %s through',
    (pathname) => {
      expect(signInRedirect(pathname, anonymous)).toBeNull()
    },
  )
})
