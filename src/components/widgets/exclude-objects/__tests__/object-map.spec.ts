import type { ExcludeObjectPart } from '@/store/printer/types'
import { objectMapLayout } from '../object-map'

describe('objectMapLayout', () => {
  const bed = { minX: -10, minY: 20, maxX: 110, maxY: 200 }
  const flip = { horizontal: false, vertical: true }
  const part: ExcludeObjectPart = {
    name: 'copy_5',
    center: [10, 40],
    polygon: [
      [0, 30],
      [20, 30],
      [10, 50]
    ],
    isExcluded: false,
    isCurrent: true
  }

  it('matches the preview orientation with a non-zero origin', () => {
    expect(objectMapLayout([part], bed, flip)).toEqual({
      viewBox: '-10 20 120 180',
      transform: 'translate(0 220) scale(1 -1)'
    })
    expect(objectMapLayout([part], bed, { horizontal: true, vertical: false })?.transform).toBe(
      'translate(100 0) scale(-1 1)'
    )
  })

  it('keeps excluded objects in place', () => {
    expect(objectMapLayout([{ ...part, isExcluded: true }], bed, flip)).toEqual(
      objectMapLayout([part], bed, flip)
    )
  })

  it('falls back to the list if any object cannot be placed', () => {
    for (const invalid of [
      { polygon: undefined },
      { center: undefined },
      { polygon: [] },
      { center: [120, 40] as [number, number] }
    ]) {
      expect(
        objectMapLayout([part, { ...part, name: 'copy_0', ...invalid }], bed, flip)
      ).toBeUndefined()
    }
  })

  it('requires objects and a valid bed', () => {
    expect(objectMapLayout([], bed, flip)).toBeUndefined()
    expect(objectMapLayout([part], { ...bed, maxY: 20 }, flip)).toBeUndefined()
  })
})
