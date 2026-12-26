import { Suspense } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { act } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import StructuredData from '../StructuredData'

/** How PostHog adds its extensions: ahead of the first script directly in `body`. */
function injectThirdPartyScript() {
  const script = document.createElement('script')
  script.src = 'https://analytics.example.com/extension.js'
  const first = document.querySelector('body > script')
  if (first) {
    first.before(script)
  } else {
    document.body.appendChild(script)
  }
}

describe('StructuredData', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('hydrates cleanly when a third-party script is injected into the page first', async () => {
    // Suspense, as in the web layout: React skips unknown elements at the root
    // of the page but not inside a boundary.
    const page = (
      <Suspense>
        <StructuredData data={{ '@type': 'CollectionPage' }} />
        <main>Bristol</main>
      </Suspense>
    )
    document.body.innerHTML = renderToString(page)
    injectThirdPartyScript()
    const onRecoverableError = vi.fn()

    const root = await act(() =>
      hydrateRoot(document.body, page, { onRecoverableError }),
    )

    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(
      document.querySelectorAll('script[type="application/ld+json"]'),
    ).toHaveLength(1)
    act(() => root.unmount())
  })
})
