export const sortStringsFunc = (
  a: { label?: string },
  b: { label?: string },
): number => {
  const labelA = a.label?.toLowerCase() ?? ''
  const labelB = b.label?.toLowerCase() ?? ''

  if (labelA < labelB) {
    return -1
  }
  if (labelA > labelB) {
    return 1
  }

  return 0
}

export const stringToBoolean = function (value: string): boolean {
  if (value === 'true') return true

  if (value === 'false') return false

  throw new Error(
    'Invalid input. This function only takes "true" or "false" and converts them to primitive boolean.',
  )
}

export const sanitizeLink = (link: string | null | undefined) => {
  if (!link) {
    return ''
  }

  let result = link
  result = result.replace('https://www.', '')
  result = result.replace('https://', '')
  result = result.replace('http://', '')
  result = result.replace(/\/$/, '')

  return result
}

export const generateSlug = (title: string) => {
  return title
    .toLowerCase()
    .trim()
    .replace(/ /g, '-')
    .replace(/[^a-z0-9-]/gi, '')
    .replace(/--/g, '-')
    .trim()
}

/**
 * Whether a URL segment could be a web or listing slug. Pages check this before
 * querying, so scanner probes like `/service_account.json` never open a database
 * connection — a burst of them once exhausted the pooler's connection limit.
 */
export const isSlug = (segment: string) => /^[a-z0-9-]+$/.test(segment)

export const removeNonAlphaNumeric = (str: string) => {
  return str.replace(/[^\w\s]/gi, '')
}

export function exclude<T extends object, K extends keyof T & string>(
  data: T,
  keys: K[],
) {
  return Object.fromEntries(
    Object.entries(data).filter(([key]) => !(keys as string[]).includes(key)),
  ) as Omit<T, K>
}

export function intersection<T>(arrays: T[][]) {
  return arrays.reduce((a, b) => a.filter((c) => b.includes(c)))
}
