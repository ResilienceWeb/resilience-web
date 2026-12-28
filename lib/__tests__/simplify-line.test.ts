import { describe, expect, it } from 'vitest'
import { simplifyLine, type LatLon } from '../simplify-line'

// About 111 metres apart, north to south
const START: LatLon = [52.2, 0.12]
const MIDDLE: LatLon = [52.201, 0.12]
const END: LatLon = [52.202, 0.12]

describe('simplifyLine', () => {
  it('drops a point the line passes through anyway', () => {
    expect(simplifyLine([START, MIDDLE, END], 5)).toEqual([START, END])
  })

  it('keeps a bend wider than the tolerance, and drops a narrower one', () => {
    const wide: LatLon = [52.201, 0.1202] // about 14 metres to the side
    const narrow: LatLon = [52.201, 0.12003] // about 2 metres
    expect(simplifyLine([START, wide, END], 5)).toEqual([START, wide, END])
    expect(simplifyLine([START, narrow, END], 5)).toEqual([START, END])
  })

  it('keeps the shape of a loop, which ends where it starts', () => {
    const corner: LatLon = [52.201, 0.122]
    expect(simplifyLine([START, MIDDLE, corner, START], 5)).toEqual([
      START,
      MIDDLE,
      corner,
      START,
    ])
  })
})
