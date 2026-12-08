import type { CameraPortraitSize } from '@/store/config/types'
import decimalRound from './decimal-round'

export type CameraLayout = {
  /** Displayed width / height */
  aspectRatio: number
  /** Camera window width, relative to the space available to it */
  widthPercent: number
  /** Unrotated size of a quarter-turned element, relative to the window */
  element: {
    widthPercent: number
    heightPercent: number
  } | null
}

/**
 * Layout for cameras that are portrait or quarter-turned. A portrait picture is sized so its long
 * side matches that of a landscape camera in the same space (`match`), or fills the width (`fill`).
 *
 * Returns `null` when the default layout already applies.
 */
const getCameraLayout = (
  sourceWidth: number,
  sourceHeight: number,
  rotation: number,
  portraitSize: CameraPortraitSize = 'match'
): CameraLayout | null => {
  if (!sourceWidth || !sourceHeight) {
    return null
  }

  const quarterTurn = rotation === 90 || rotation === 270
  const aspectRatio = quarterTurn ? sourceHeight / sourceWidth : sourceWidth / sourceHeight

  if (!quarterTurn && aspectRatio >= 1) {
    return null
  }

  return {
    aspectRatio: decimalRound(aspectRatio, 4),
    widthPercent: portraitSize === 'fill' ? 100 : decimalRound(Math.min(aspectRatio, 1) * 100, 4),
    element: quarterTurn
      ? {
          widthPercent: decimalRound(100 / aspectRatio, 4),
          heightPercent: decimalRound(100 * aspectRatio, 4)
        }
      : null
  }
}

export default getCameraLayout
