export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

type ApiFetchInit = RequestInit & {
  /** Sent as a JSON body, with the matching Content-Type. */
  json?: unknown
}

/**
 * `fetch` for the app's own API routes. Resolves to the parsed JSON body, and
 * throws an `ApiError` on a non-OK response so React Query reports it as an
 * error instead of handing back an empty result.
 */
export async function apiFetch<T = any>(
  url: string,
  { json, headers, ...init }: ApiFetchInit = {},
): Promise<T> {
  const response = await fetch(
    url,
    json === undefined
      ? { ...init, headers }
      : {
          ...init,
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify(json),
        },
  )
  const text = await response.text()

  if (!response.ok) {
    throw new ApiError(
      serverMessage(text) ??
        `Something went wrong (${response.status}). Please try again.`,
      response.status,
    )
  }

  return (text ? JSON.parse(text) : undefined) as T
}

// Routes answer with `{ error }`, `{ message }` or, in a few places, plain text.
function serverMessage(text: string): string | undefined {
  try {
    const body = JSON.parse(text)
    const message = body?.error ?? body?.message
    return typeof message === 'string' && message ? message : undefined
  } catch {
    return text.trim() || undefined
  }
}
