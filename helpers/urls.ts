/** Public production addresses, which canonical links use in every environment. */
export function webUrl(webSlug: string) {
  return `https://${webSlug}.resilienceweb.org.uk`
}

export function listingUrl(webSlug: string, slug: string) {
  return `${webUrl(webSlug)}/${slug}`
}
