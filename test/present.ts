/** The value, once it is known to be there. Fails the test if it isn't. */
export function present<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) {
    throw new Error('Expected a value, but there was none')
  }
  return value
}
