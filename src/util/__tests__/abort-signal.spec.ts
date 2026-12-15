import { anySignal } from '../abort-signal'

afterEach(() => {
  vi.unstubAllGlobals()
})

it('propagates cancellation when AbortSignal.any is unavailable', () => {
  vi.stubGlobal('AbortSignal', { timeout: AbortSignal.timeout })
  const request = new AbortController()
  const combined = anySignal([AbortSignal.timeout(3000), request.signal])

  expect(combined.aborted).toBe(false)
  request.abort(new Error('cancelled'))
  expect(combined.aborted).toBe(true)
  expect(combined.reason).toBe(request.signal.reason)
})
