const SITE_NAME = 'Resilience Web'

export function webPageTitle(webTitle: string): string {
  return `${webTitle.trim()} community and environmental groups | ${SITE_NAME}`
}

/** Names the place, unless the listing's own title already does. */
export function listingPageTitle(title: string, webTitle: string): string {
  const name = title.trim()
  const place = webTitle.trim()
  const namesPlace = name.toLowerCase().includes(place.toLowerCase())
  return `${namesPlace ? name : `${name}, ${place}`} | ${SITE_NAME}`
}
