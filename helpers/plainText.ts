import sanitizeHtml from 'sanitize-html'

const BLOCK_TAG =
  /<\/?(?:blockquote|br|div|h[1-6]|hr|li|ol|p|pre|table|td|th|tr|ul)\b[^>]*>/gi

export function plainText(html: string | null | undefined): string {
  return (
    sanitizeHtml((html ?? '').replace(BLOCK_TAG, ' $& '), {
      allowedTags: [],
      allowedAttributes: {},
    })
      // sanitize-html returns HTML, so these four come back escaped. `&amp;`
      // goes last or `&amp;lt;` would be decoded twice.
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim()
  )
}
