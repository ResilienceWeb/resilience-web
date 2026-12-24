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
  await expect(
    webs.getByRole('link', { name: 'Cambridge', exact: true }),
  ).toBeVisible()
  await expect(
    webs.getByRole('link', { name: 'Durham', exact: true }),
  ).toBeVisible()
})

test('Pinching the map zooms it in and names the webs', async ({ page }) => {
  await page.goto('/')

  const marker = page
    .locator('.webs-map')
    .getByRole('button', { name: 'Durham' })
  await marker.hover()
  await expect(marker.getByText('Durham')).toBeHidden()

  // Browsers report a trackpad pinch as ctrl+wheel
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, -150)
  await page.keyboard.up('Control')

  await expect(marker.getByText('Durham')).toBeVisible()
})
