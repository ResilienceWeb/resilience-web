import { getSessionCookie } from 'better-auth/cookies'

const SIGN_IN_GATED_PREFIXES = ['/edit/', '/new-listing/']

// Crawlers follow every listing's Edit link. Redirecting them from the page
// woke a function, often cold, and queried the listing first. The layouts
// still do the real session check; this only turns away who has no cookie.
export function signInRedirect(
  pathname: string,
  headers: Headers,
): string | null {
  const gated = SIGN_IN_GATED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix),
  )
  if (!gated || getSessionCookie(headers)) {
    return null
  }

  return `/auth/signin?redirectTo=${pathname}`
}
