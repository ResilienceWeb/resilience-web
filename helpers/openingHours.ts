const DAYS: Record<string, string> = {
  Mo: 'Mon',
  Tu: 'Tue',
  We: 'Wed',
  Th: 'Thu',
  Fr: 'Fri',
  Sa: 'Sat',
  Su: 'Sun',
  PH: 'Public holidays',
}

const DAY = '(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)'
const SPAN = '\\d{1,2}:\\d{2}-\\d{1,2}:\\d{2}'
const RULE = new RegExp(
  `^(?:(${DAY}(?:[-,]${DAY})*) )?(${SPAN}(?:,${SPAN})*|off|closed)$`,
)

function formatTime(time: string): string {
  const [hour = 0, minute = 0] = time.split(':').map(Number)
  if (hour % 24 === 0 && minute === 0) return 'midnight'
  const minutes = minute === 0 ? '' : `:${String(minute).padStart(2, '0')}`
  return `${hour % 12 || 12}${minutes}${hour % 24 < 12 ? 'am' : 'pm'}`
}

const spaced = (value: string) =>
  value.replaceAll('-', '–').replaceAll(',', ', ')

/**
 * Turns OpenStreetMap opening hours, e.g. `Mo-Fr 09:00-17:00; Su off`, into a
 * line per rule. The format can also express seasons, week numbers and sunset;
 * anything beyond days and times gives `null`, since showing only the part we
 * understood could send someone to a closed door.
 */
export function formatOpeningHours(value: string): string[] | null {
  if (value.trim() === '24/7') return ['Open 24 hours']

  const lines: string[] = []
  for (const part of value.split(';')) {
    const rule = part
      .trim()
      .replace(/\s*([-,])\s*/g, '$1')
      .replace(/\s+/g, ' ')
    if (!rule) continue
    const [, days, times] = RULE.exec(rule) ?? []
    if (!times) return null

    const dayLabel = days
      ? spaced(days).replace(/[A-Z][a-zH]/g, (day) => DAYS[day] ?? day)
      : 'Every day'
    const isClosed = times === 'off' || times === 'closed'
    lines.push(
      `${dayLabel}: ${
        isClosed ? 'closed' : spaced(times).replace(/\d+:\d+/g, formatTime)
      }`,
    )
  }
  return lines.length > 0 ? lines : null
}
