export type SourceSize = {
  width: number
  height: number
}

/**
 * Intrinsic size of a camera stream element, or `null` while it is not known (an image reports
 * 0x0 while its next frame loads). An iframe cannot report its content size, so its
 * `aspectRatio` ("4:3" or "4/3") is used instead.
 */
const getSourceSize = (element: Element, aspectRatio?: string): SourceSize | null => {
  let width: number
  let height: number

  if (element instanceof HTMLVideoElement) {
    width = element.videoWidth
    height = element.videoHeight
  } else if (element instanceof HTMLImageElement) {
    width = element.naturalWidth
    height = element.naturalHeight
  } else {
    ;[width, height] = (aspectRatio || '16:9').split(/[:/]/).map(Number)
  }

  return width && height ? { width, height } : null
}

export default getSourceSize
