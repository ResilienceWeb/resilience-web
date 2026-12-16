import { expect, type Page } from '@playwright/test'

/**
 * Web pages are server-rendered, so their tabs are visible before React has
 * hydrated them, and a click in that window is dropped. Retry until it takes.
 */
export async function selectTab(page: Page, name: string) {
  const tab = page.getByRole('tab', { name })
  await expect(async () => {
    await tab.click()
    await expect(tab).toHaveAttribute('aria-selected', 'true', {
      timeout: 1000,
    })
  }).toPass()
}
