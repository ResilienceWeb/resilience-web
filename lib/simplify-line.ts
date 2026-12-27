export type LatLon = [lat: number, lon: number]

const METRES_PER_DEGREE = 111_000

/** Metres from `point` to the nearest part of the segment `start`–`end`. */
function distanceToSegment(point: LatLon, start: LatLon, end: LatLon): number {
  // A degree of longitude shrinks towards the poles.
  const scale = Math.cos((start[0] * Math.PI) / 180)
  const x = (end[1] - start[1]) * scale
  const y = end[0] - start[0]
  const px = (point[1] - start[1]) * scale
  const py = point[0] - start[0]
  const lengthSquared = x * x + y * y
  const along =
    lengthSquared === 0
      ? 0
      : Math.max(0, Math.min(1, (px * x + py * y) / lengthSquared))
  return Math.hypot(px - along * x, py - along * y) * METRES_PER_DEGREE
}

/**
 * Drops the points a line can do without while staying within `tolerance`
 * metres of its original course (Douglas–Peucker).
 */
export function simplifyLine(line: LatLon[], tolerance: number): LatLon[] {
  const start = line[0]
  const end = line.at(-1)
  if (!start || !end || line.length <= 2) return line

  let furthest = 0
  let furthestIndex = 0
  for (const [index, point] of line.entries()) {
    const distance = distanceToSegment(point, start, end)
    if (distance > furthest) {
      furthest = distance
      furthestIndex = index
    }
  }
  if (furthest <= tolerance) return [start, end]

  return [
    ...simplifyLine(line.slice(0, furthestIndex + 1), tolerance).slice(0, -1),
    ...simplifyLine(line.slice(furthestIndex), tolerance),
  ]
}
