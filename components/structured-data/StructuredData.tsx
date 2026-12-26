import { serializeStructuredData } from '@helpers/structuredData'

export default function StructuredData({ data }: { data: object | null }) {
  if (!data) {
    return null
  }

  return (
    // The wrapper stops this being a `body > script`. PostHog inserts its own
    // scripts before the first of those, which broke hydration of this one.
    <div hidden>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeStructuredData(data) }}
      />
    </div>
  )
}
