import { plainText } from './plainText'

const MAX_LENGTH = 160
const OMISSION = '...'
const CLAUSE_BREAK = /[,.] /g
// Below this a clause break costs more of the snippet than the tidy ending is
// worth: "Discover 50 fun..." says nothing about the page.
const MIN_CLAUSE_LENGTH = 100

export function metaDescription(html: string | null | undefined): string {
  const text = plainText(html)
  if (text.length <= MAX_LENGTH) {
    return text
  }

  // One character over, so a break or space right at the limit still counts.
  const cut = text.slice(0, MAX_LENGTH - OMISSION.length + 1)
  const lastClause = [...cut.matchAll(CLAUSE_BREAK)].at(-1)?.index ?? -1
  const end =
    lastClause >= MIN_CLAUSE_LENGTH ? lastClause : cut.lastIndexOf(' ')

  return (
    (end > 0 ? cut.slice(0, end) : cut.slice(0, -1)).replace(/[\s,.]+$/, '') +
    OMISSION
  )
}
