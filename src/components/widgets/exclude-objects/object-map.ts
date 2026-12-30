import type { BedSize, ExcludeObjectPart } from '@/store/printer/types'

export function objectMapLayout(
  parts: ExcludeObjectPart[],
  { minX, minY, maxX, maxY }: BedSize,
  { horizontal, vertical }: { horizontal: boolean; vertical: boolean }
) {
  const inBounds = ([x, y]: number[]) => x >= minX && x <= maxX && y >= minY && y <= maxY

  // A partial map can make two identical copies look like different positions.
  if (
    !(maxX > minX && maxY > minY) ||
    !parts.length ||
    !parts.every(
      ({ center, polygon }) =>
        center && inBounds(center) && polygon && polygon.length >= 3 && polygon.every(inBounds)
    )
  ) {
    return
  }

  const offsetX = horizontal ? minX + maxX : 0
  const offsetY = vertical ? minY + maxY : 0
  return {
    viewBox: `${minX} ${minY} ${maxX - minX} ${maxY - minY}`,
    transform: `translate(${offsetX} ${offsetY}) scale(${horizontal ? -1 : 1} ${vertical ? -1 : 1})`
  }
}
