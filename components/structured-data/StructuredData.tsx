import { serializeStructuredData } from '@helpers/structuredData'

export default function StructuredData({ data }: { data: object | null }) {
  if (!data) {
    return null
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeStructuredData(data) }}
    />
  )
}
