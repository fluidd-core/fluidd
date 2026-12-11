import { computeVirtualRange } from '../virtual-scroll'

describe('computeVirtualRange', () => {
  it('renders all items without spacers when below or at threshold', () => {
    expect(computeVirtualRange(80, 200, 500, 48, 15, 80)).toEqual({
      startIndex: 0,
      endIndex: 80,
      topSpacerHeight: 0,
      bottomSpacerHeight: 0
    })
  })

  it('renders all items when rowHeight or viewportHeight is invalid', () => {
    expect(computeVirtualRange(500, 0, 0, 48)).toEqual({
      startIndex: 0,
      endIndex: 500,
      topSpacerHeight: 0,
      bottomSpacerHeight: 0
    })

    expect(computeVirtualRange(500, 0, 500, 0)).toEqual({
      startIndex: 0,
      endIndex: 500,
      topSpacerHeight: 0,
      bottomSpacerHeight: 0
    })
  })

  it('computes initial window at top of large list', () => {
    const range = computeVirtualRange(752, 0, 480, 48, 15, 80)

    expect(range).toEqual({
      startIndex: 0,
      endIndex: 25,
      topSpacerHeight: 0,
      bottomSpacerHeight: (752 - 25) * 48
    })
  })

  it('computes middle window with top and bottom spacers', () => {
    const range = computeVirtualRange(752, 4800, 480, 48, 15, 80)

    expect(range).toEqual({
      startIndex: 85,
      endIndex: 125,
      topSpacerHeight: 85 * 48,
      bottomSpacerHeight: (752 - 125) * 48
    })
  })

  it('clamps window at the bottom of the list', () => {
    const range = computeVirtualRange(752, 752 * 48, 480, 48, 15, 80)

    expect(range.endIndex).toBe(752)
    expect(range.bottomSpacerHeight).toBe(0)
    expect(range.topSpacerHeight).toBe(range.startIndex * 48)
  })
})
