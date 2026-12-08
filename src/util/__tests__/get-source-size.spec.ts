/**
 * @vitest-environment jsdom
 */
import getSourceSize from '../get-source-size'

const element = (tag: string, properties: Record<string, number> = {}) => {
  const result = document.createElement(tag)

  for (const [name, value] of Object.entries(properties)) {
    Object.defineProperty(result, name, { value })
  }

  return result
}

describe('getSourceSize', () => {
  it('Expects the intrinsic size of a video', () => {
    const video = element('video', { videoWidth: 1920, videoHeight: 1080 })

    expect(getSourceSize(video)).toEqual({ width: 1920, height: 1080 })
  })

  it('Expects the natural size of an image', () => {
    const image = element('img', { naturalWidth: 1080, naturalHeight: 1920 })

    expect(getSourceSize(image)).toEqual({ width: 1080, height: 1920 })
  })

  it.each(['img', 'video'])('Expects no size from a %s that is still loading', tag => {
    expect(getSourceSize(element(tag))).toBeNull()
  })

  it.each(['4:3', '4/3', '4 / 3'])('Expects an iframe to use the aspect ratio "%s"', ratio => {
    expect(getSourceSize(element('iframe'), ratio)).toEqual({ width: 4, height: 3 })
  })

  it.each([undefined, ''])('Expects an iframe without an aspect ratio to be 16:9', ratio => {
    expect(getSourceSize(element('iframe'), ratio)).toEqual({ width: 16, height: 9 })
  })

  it('Expects no size from an unreadable aspect ratio', () => {
    expect(getSourceSize(element('iframe'), 'wide')).toBeNull()
  })
})
