import { test, expect } from '@playwright/test'
import { selectTab } from './support/tabs.ts'

test('Web title is displayed', async ({ page }) => {
  await page.goto('http://durham.localhost:4000')

  await expect(
    page.getByRole('heading', { level: 2, exact: true, name: 'Durham' }),
  ).toBeVisible()
})

test('Listings are loaded', async ({ page }) => {
  await page.goto('http://durham.localhost:4000')

  await selectTab(page, 'List')

  await expect(page.getByText('Conservation Research Institute')).toBeVisible()
  await expect(page.getByText('Durham Community Kitchen')).toBeVisible()
})
