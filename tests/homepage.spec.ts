import { test, expect } from '@playwright/test'

test('Titles are displayed', async ({ page }) => {
  await page.goto('/')

  await expect(page).toHaveTitle(/Resilience Web/)

  await expect(
    page.getByRole('heading', {
      name: 'Empowering place-based community action',
    }),
  ).toBeVisible()

  await expect(page.getByText('Find a Resilience Web near you')).toBeVisible()
})

test('Webs are listed', async ({ page }) => {
  await page.goto('/')

  const webs = page.getByRole('list', { name: 'Resilience Webs' })
  await expect(webs.getByRole('link', { name: 'Cambridge' })).toBeVisible()
  await expect(webs.getByRole('link', { name: 'Durham' })).toBeVisible()
})
