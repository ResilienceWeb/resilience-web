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

test('Pinching the map zooms it and names the webs', async ({ page }) => {
  await page.goto('/')

  // Browsers report a trackpad pinch as ctrl+wheel
  const pinch = async (deltaY: number) => {
    await page.keyboard.down('Control')
    await page.mouse.wheel(0, deltaY)
    await page.keyboard.up('Control')
  }

  const marker = page
    .locator('.webs-map')
    .getByRole('button', { name: 'Durham' })
  await marker.hover()

  // How far in the map starts depends on which webs there are, so zoom out first
  await pinch(100)
  await expect(marker.getByText('Durham')).toBeHidden()

  await pinch(-200)
  await expect(marker.getByText('Durham')).toBeVisible()
})
