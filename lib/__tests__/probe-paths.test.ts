import { describe, expect, it } from 'vitest'
import { isProbePath } from '../probe-paths'

describe('isProbePath', () => {
  it.each([
    '/service_account.json',
    '/sitemaps/main.xml',
    '/config.yml',
    '/.aws/credentials.bak',
    '/wp-login.php',
    '/.env',
  ])('rejects %s, which only a scanner asks for', (pathname) => {
    expect(isProbePath(pathname)).toBe(true)
  })

  it.each([
    '/',
    '/food-hub',
    '/cambridge/food-hub',
    '/logo.png',
    '/manifest.webmanifest',
    '/favicon.svg',
    '/icons/green-map/bicycle.svg',
    '/tinymce/tinymce.min.js',
    '/tinymce/skins/ui/oxide/skin.min.css',
    '/tinymce/license.md',
  ])('lets %s through', (pathname) => {
    expect(isProbePath(pathname)).toBe(false)
  })
})
