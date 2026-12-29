const PROBE_PATTERNS = [
  '.php',
  '.asp',
  '.aspx',
  '.jsp',
  '.cgi',
  'wp-',
  'wordpress',
  'xmlrpc',
  '.env',
  '.git',
  'phpmyadmin',
  '.sql',
  'backup',
]

// The file types public/ and the Next build actually serve through the proxy.
// Anything else with an extension falls through to the [subdomain] routes,
// which can only answer it with a 404 after a cold start and a database query.
const SERVED_EXTENSIONS = new Set([
  'avif',
  'css',
  'gif',
  'ico',
  'jpeg',
  'jpg',
  'js',
  'map',
  'md',
  'png',
  'svg',
  'ttf',
  'txt',
  'webmanifest',
  'webp',
  'woff',
  'woff2',
])

/** Paths only a vulnerability scanner asks for, answered 404 at the edge. */
export function isProbePath(pathname: string) {
  const path = pathname.toLowerCase()

  if (PROBE_PATTERNS.some((pattern) => path.includes(pattern))) {
    return true
  }

  const lastSegment = path.slice(path.lastIndexOf('/') + 1)
  const dot = lastSegment.lastIndexOf('.')
  if (dot === -1) {
    return false
  }

  return !SERVED_EXTENSIONS.has(lastSegment.slice(dot + 1))
}
