import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'
import { server } from '../msw/server.ts'
import { redirect, resetRoute, route, router } from '../next-navigation.ts'
import { signOut } from '../session.ts'

// Components read the current route from `next/navigation`, which has no
// implementation under jsdom. Backed by `test/next-navigation.ts` so a test can
// set the route or assert on navigation.
// Static image imports resolve to a URL string under Vite rather than Next's
// `{ src, width, height }` object, and `next/link` wants a router. Both render
// as the plain elements they become in the browser, which is also what a test
// driving the UI actually cares about.
vi.mock('next/image', () => ({
  default: ({ src, alt, ...rest }: Record<string, unknown>) => {
    // Strip the props that are Next's own and not valid DOM attributes.
    const {
      fill,
      priority,
      quality,
      placeholder,
      blurDataURL,
      loader,
      sizes,
      unoptimized,
      ...imgProps
    } = rest
    const resolved =
      typeof src === 'string' ? src : (src as { src?: string })?.src
    return (
      // eslint-disable-next-line @next/next/no-img-element -- this is the stub that replaces next/image
      <img
        src={resolved}
        alt={alt as string}
        // What `priority` turns into in the browser, so a test can see whether
        // an image was asked for up front or left until it scrolls into view.
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        {...imgProps}
      />
    )
  },
}))

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: Record<string, unknown>) => {
    const { prefetch, replace, scroll, shallow, ...anchorProps } = rest
    return (
      <a href={typeof href === 'string' ? href : String(href)} {...anchorProps}>
        {children as React.ReactNode}
      </a>
    )
  },
}))

vi.mock('next/navigation', () => ({
  useParams: () => route.params,
  usePathname: () => route.pathname,
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(),
  redirect: (url: string) => redirect(url),
  notFound: vi.fn(),
}))

// Better Auth keeps the session in the browser and there is no browser here,
// so `useSession` reads from `test/session.ts` instead — the same store the
// integration tests drive with `signInAs()`. This and `next/navigation` above
// are the only two places the component suite knows what it is running on.
// `authClient` is a real Better Auth client, so its calls are plain HTTP to
// /api/auth that a test stubs with MSW like any other endpoint.
vi.mock('@auth-client', async (importActual) => {
  const { sessionStore } = await import('../session.ts')
  const { ERROR_MESSAGES } = await importActual<typeof import('@auth-client')>()
  const { createAuthClient } = await import('better-auth/react')
  const { adminClient, emailOTPClient } =
    await import('better-auth/client/plugins')
  // Better Auth holds on to `fetch` from when it loads, before MSW patches it,
  // and takes its base URL from BETTER_AUTH_URL in .env, so the app's own
  // client sends test requests to a real local server. Look `fetch` up on each
  // call, and stay on the page's origin.
  const authClient = createAuthClient({
    baseURL: `${window.location.origin}/api/auth`,
    plugins: [adminClient(), emailOTPClient()],
    fetchOptions: {
      customFetchImpl: (input, init) => fetch(input, init),
    },
  })
  return {
    useSession: () => ({
      data: sessionStore.current,
      isPending: false,
      error: null,
    }),
    signIn: vi.fn(),
    signOut: vi.fn(),
    authClient,
    ERROR_MESSAGES,
  }
})

// TinyMCE loads its editor as a separate script and takes over a real document to
// render into. It stands in for a text box, so that is what it renders as here
// — a test types a description the same way a visitor does. The remaining props
// are the id and labelling that `FormControl` hands down, so the field keeps
// its accessible name.
vi.mock('@tinymce/tinymce-react', () => ({
  Editor: ({
    value,
    onEditorChange,
    onBlur,
    tinymceScriptSrc: _tinymceScriptSrc,
    licenseKey: _licenseKey,
    init: _init,
    ...rest
  }: Record<string, any>) => (
    <textarea
      {...rest}
      value={value ?? ''}
      onBlur={onBlur}
      onChange={(event) => onEditorChange?.(event.target.value)}
    />
  ),
}))

// Analytics is an outbound edge: tests drive real user journeys and must not
// report them anywhere.
vi.mock('posthog-js', () => ({
  default: { capture: vi.fn(), init: vi.fn(), identify: vi.fn() },
}))

// The same goes for error reporting — and `@sentry/nextjs` reaches for its
// webpack plugin on import, which throws outside a Next build.
vi.mock('@sentry/nextjs', () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
  setUser: vi.fn(),
  setTag: vi.fn(),
  addBreadcrumb: vi.fn(),
}))

// `error` so a request the tests forgot to stub fails loudly instead of
// silently resolving to something unexpected.
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))

afterEach(() => {
  cleanup()
  server.resetHandlers()
  resetRoute()
  signOut()
})

afterAll(() => server.close())

/**
 * jsdom doesn't implement these, and Radix (which every shadcn/ui component is
 * built on) reaches for them during mount. Without the stubs, rendering almost
 * any dialog, select or popover throws.
 */
if (!window.matchMedia) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
}

/* eslint-disable no-empty-function -- the observers only need to exist, not observe */
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

if (!globalThis.IntersectionObserver) {
  globalThis.IntersectionObserver = class {
    root = null
    rootMargin = ''
    thresholds = []
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return []
    }
  } as unknown as typeof IntersectionObserver
}
/* eslint-enable no-empty-function */

// jsdom defines scrollTo but throws from it, so this one is replaced outright
// rather than filled in.
window.scrollTo = vi.fn()

/* eslint-disable @typescript-eslint/unbound-method -- assigning stubs onto the
   prototype is the point here; nothing is being detached and called. */
Element.prototype.scrollIntoView ??= vi.fn()
Element.prototype.hasPointerCapture ??= vi.fn(() => false)
Element.prototype.setPointerCapture ??= vi.fn()
Element.prototype.releasePointerCapture ??= vi.fn()

// jsdom does no layout, so nothing is at any point. input-otp asks anyway, to
// spot password-manager badges sitting over the code field.
document.elementFromPoint ??= vi.fn(() => null)
/* eslint-enable @typescript-eslint/unbound-method */
