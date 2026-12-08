import getCameraLayout from '../get-camera-layout'

describe('getCameraLayout', () => {
  it.each([0, 180])(
    'Expects a landscape source rotated %i to keep the default layout',
    rotation => {
      expect(getCameraLayout(1920, 1080, rotation)).toBeNull()
    }
  )

  it.each([0, 90])(
    'Expects an unknown source size (rotation %i) to keep the default layout',
    rotation => {
      expect(getCameraLayout(0, 0, rotation)).toBeNull()
    }
  )

  it.each([90, 270])('Expects a landscape source rotated %i to be a transposed tile', rotation => {
    expect(getCameraLayout(1920, 1080, rotation)).toEqual({
      aspectRatio: 0.5625,
      widthPercent: 56.25,
      element: { widthPercent: 177.7778, heightPercent: 56.25 }
    })
  })

  it('Expects a native portrait source to be a transposed tile', () => {
    expect(getCameraLayout(1080, 1920, 0)).toEqual({
      aspectRatio: 0.5625,
      widthPercent: 56.25,
      element: null
    })
  })

  it('Expects a portrait source rotated 90 to fill the width as landscape', () => {
    expect(getCameraLayout(1080, 1920, 90)).toEqual({
      aspectRatio: 1.7778,
      widthPercent: 100,
      element: { widthPercent: 56.25, heightPercent: 177.7778 }
    })
  })

  it.each([
    [1920, 1080, 90],
    [1080, 1920, 0]
  ])(
    'Expects a portrait %ix%i rotated %i to fill the width when asked',
    (width, height, rotation) => {
      expect(getCameraLayout(width, height, rotation, 'fill')).toMatchObject({
        aspectRatio: 0.5625,
        widthPercent: 100
      })
    }
  )

  it('Expects fill to leave a landscape source on the default layout', () => {
    expect(getCameraLayout(1920, 1080, 0, 'fill')).toBeNull()
  })
})
