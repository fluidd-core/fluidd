/**
 * @vitest-environment jsdom
 */

import '../monacoFoldingRangesWorker'

const getFoldingRanges = (language: string, lines: string[]) => {
  const postMessage = vi.spyOn(self, 'postMessage').mockImplementation(() => undefined)

  self.onmessage?.(new MessageEvent('message', { data: { language, lines } }))

  return postMessage.mock.lastCall?.[0]
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('gcode object folding', () => {
  it.each(['EXCLUDE_OBJECT_END', 'EXCLUDE_OBJECT_END NAME=cube'])('ends the fold on "%s"', end => {
    const lines = ['EXCLUDE_OBJECT_START NAME=cube', 'G1 X1', end, 'G1 X2']

    expect(getFoldingRanges('gcode', lines)).toEqual({
      action: 'result',
      result: [{ kind: 'region', start: 1, end: 2 }]
    })
  })
})
