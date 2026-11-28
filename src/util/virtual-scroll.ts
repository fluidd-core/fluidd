export interface VirtualRange {
  startIndex: number
  endIndex: number
  topSpacerHeight: number
  bottomSpacerHeight: number
}

export const computeVirtualRange = (
  totalItems: number,
  scrollTop: number,
  viewportHeight: number,
  rowHeight: number,
  overscan = 15,
  threshold = 80
): VirtualRange => {
  if (totalItems <= threshold || rowHeight <= 0 || viewportHeight <= 0) {
    return {
      startIndex: 0,
      endIndex: totalItems,
      topSpacerHeight: 0,
      bottomSpacerHeight: 0
    }
  }

  const clampedScrollTop = Math.max(0, scrollTop)
  const visibleStart = Math.floor(clampedScrollTop / rowHeight)
  const visibleCount = Math.ceil(viewportHeight / rowHeight)

  const startIndex = Math.max(0, visibleStart - overscan)
  const endIndex = Math.min(totalItems, visibleStart + visibleCount + overscan)

  return {
    startIndex,
    endIndex,
    topSpacerHeight: startIndex * rowHeight,
    bottomSpacerHeight: (totalItems - endIndex) * rowHeight
  }
}
