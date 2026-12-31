import { selectMoreAccessibleColor } from '@helpers/colors'
import TagLabel from '@components/tag-label'
import { Badge } from '@components/ui/badge'

/** A tag as it appears on a listing page. */
export default function TagChip({
  tag,
}: {
  tag: { label: string; icon?: string | null; color?: string | null }
}) {
  const backgroundColor = tag.color ?? '#64748b'

  return (
    <Badge
      className="cursor-pointer px-2.5 py-0.5 text-xs font-medium tracking-wide transition-opacity select-none hover:opacity-90"
      style={{
        backgroundColor,
        color: selectMoreAccessibleColor(backgroundColor, '#3f3f40', '#fff'),
      }}
    >
      <TagLabel tag={tag} />
    </Badge>
  )
}
