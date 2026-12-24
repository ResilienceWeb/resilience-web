type DateValue = Date | string | null

type WebWithActivity = {
  updatedAt?: DateValue
  listings?: { updatedAt?: DateValue }[]
}

const getLatestListingUpdate = (listings: WebWithActivity['listings']) => {
  if (!listings?.length) return null

  let latestDate: Date | null = null
  for (const listing of listings) {
    if (!listing.updatedAt) continue
    const date = new Date(listing.updatedAt)
    if (!latestDate || date > latestDate) {
      latestDate = date
    }
  }
  return latestDate
}

export const getLastActivityDate = (web: WebWithActivity) => {
  const webLastUpdated = web.updatedAt ? new Date(web.updatedAt) : null
  const listingsLastUpdated = getLatestListingUpdate(web.listings)

  if (!webLastUpdated) return listingsLastUpdated
  if (!listingsLastUpdated) return webLastUpdated

  return new Date(
    Math.max(webLastUpdated.getTime(), listingsLastUpdated.getTime()),
  )
}

export const isWebActive = (web: WebWithActivity) => {
  const threeMonthsAgo = new Date()
  threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3)

  const lastActivity = getLastActivityDate(web)
  if (!lastActivity) return false

  return lastActivity > threeMonthsAgo
}
