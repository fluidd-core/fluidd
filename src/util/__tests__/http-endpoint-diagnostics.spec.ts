/**
 * @vitest-environment jsdom
 */

import diagnoseHttpEndpoint from '../http-endpoint-diagnostics'

describe('diagnoseHttpEndpoint', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it.each([200, 404, 500])(
    'returns reachable when the cors fetch resolves (status %i)',
    async status => {
      const fetchMock = vi.fn().mockResolvedValue({ type: 'basic', status })
      vi.stubGlobal('fetch', fetchMock)

      const result = await diagnoseHttpEndpoint('http://printer.local', {
        probePath: '/access/info'
      })

      expect(result).toEqual({ kind: 'reachable', status })
      expect(fetchMock).toHaveBeenCalledTimes(1)
    }
  )

  it.each([
    ['opaqueredirect', 0],
    ['basic', 401],
    ['basic', 403]
  ])('returns auth-proxy for a %s response (status %i)', async (type, status) => {
    const fetchMock = vi.fn().mockResolvedValue({ type, status })
    vi.stubGlobal('fetch', fetchMock)

    const result = await diagnoseHttpEndpoint('http://printer.local', { probePath: '/access/info' })

    expect(result).toEqual({ kind: 'auth-proxy' })
    expect(fetchMock.mock.calls[0][0]).toMatch(/^http:\/\/printer\.local\/access\/info\?t=\d+$/)
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ redirect: 'manual' })
  })

  it.each([
    [403, 'host-not-allowed'],
    [401, 'auth-proxy']
  ])('returns the result for a Moonraker error (status %i)', async (status, kind) => {
    const body = { error: { code: status, message: 'Forbidden', traceback: 'Traceback' } }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body, { status })))

    const result = await diagnoseHttpEndpoint('http://printer.local', { probePath: '/access/info' })

    expect(result).toEqual({ kind })
  })

  it.each([
    ['accepts', true, { kind: 'reachable', status: 200 }],
    ['rejects', false, { kind: 'unexpected-response', status: 200 }]
  ])('returns the result when isExpectedResponse %s the response', async (_, expected, result) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ type: 'basic', status: 200 }))

    await expect(
      diagnoseHttpEndpoint('http://printer.local', {
        probePath: '/access/info',
        isExpectedResponse: async () => expected
      })
    ).resolves.toEqual(result)
  })

  it('returns unexpected-response when isExpectedResponse throws', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ type: 'basic', status: 200 }))

    const result = await diagnoseHttpEndpoint('http://printer.local', {
      probePath: '/access/info',
      isExpectedResponse: () => Promise.reject(new SyntaxError('Unexpected token <'))
    })

    expect(result).toEqual({ kind: 'unexpected-response', status: 200 })
  })

  it('returns unreachable when the timeout fires while isExpectedResponse reads the body', async () => {
    const timeoutController = new AbortController()
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeoutController.signal)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ type: 'basic', status: 200 }))

    const result = await diagnoseHttpEndpoint('http://printer.local', {
      probePath: '/access/info',
      timeout: 3000,
      isExpectedResponse: () => {
        timeoutController.abort()

        return Promise.reject(new DOMException('timed out', 'TimeoutError'))
      }
    })

    expect(result).toEqual({ kind: 'unreachable' })
  })

  it('returns cancelled when the signal aborts while isExpectedResponse reads the body', async () => {
    const controller = new AbortController()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ type: 'basic', status: 200 }))

    const result = await diagnoseHttpEndpoint('http://printer.local', {
      probePath: '/access/info',
      signal: controller.signal,
      isExpectedResponse: () => {
        controller.abort()

        return Promise.reject(new DOMException('aborted', 'AbortError'))
      }
    })

    expect(result).toEqual({ kind: 'cancelled' })
  })

  it('returns cancelled when the signal aborts while reading a rejection body', async () => {
    const controller = new AbortController()
    const json = () => {
      controller.abort()

      return Promise.reject(new DOMException('aborted', 'AbortError'))
    }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ type: 'basic', status: 403, json }))

    const result = await diagnoseHttpEndpoint('http://printer.local', {
      probePath: '/access/info',
      signal: controller.signal
    })

    expect(result).toEqual({ kind: 'cancelled' })
  })

  it('returns unreachable without a no-cors fetch when the cors fetch times out', async () => {
    const timeoutController = new AbortController()
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeoutController.signal)
    const fetchMock = vi.fn().mockImplementation(() => {
      timeoutController.abort()

      return Promise.reject(new DOMException('timed out', 'TimeoutError'))
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await diagnoseHttpEndpoint('http://printer.local', {
      probePath: '/access/info',
      timeout: 3000
    })

    expect(result).toEqual({ kind: 'unreachable' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('retries without credentials when the credentialed fetch fails', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({ type: 'basic', status: 200 })
    vi.stubGlobal('fetch', fetchMock)

    const result = await diagnoseHttpEndpoint('http://printer.local', {
      probePath: '/access/info'
    })

    expect(result).toEqual({ kind: 'reachable', status: 200 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ credentials: 'include' })
    expect(fetchMock.mock.calls[1][1].credentials).toBeUndefined()
  })

  it('does not retry without credentials when the signal aborts', async () => {
    const controller = new AbortController()
    const fetchMock = vi.fn().mockImplementation(() => {
      controller.abort()

      return Promise.reject(new DOMException('aborted', 'AbortError'))
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await diagnoseHttpEndpoint('http://printer.local', {
      probePath: '/access/info',
      signal: controller.signal
    })

    expect(result).toEqual({ kind: 'cancelled' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('returns cors when the cors fetches fail but the no-cors fetch succeeds', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({ type: 'opaque' })
    vi.stubGlobal('fetch', fetchMock)

    const result = await diagnoseHttpEndpoint('http://printer.local', { probePath: '/access/info' })

    expect(result).toEqual({ kind: 'cors' })
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock.mock.calls[2][1]).toMatchObject({ mode: 'no-cors' })
  })

  it('returns unreachable when every fetch fails', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    vi.stubGlobal('fetch', fetchMock)

    const result = await diagnoseHttpEndpoint('http://printer.local', { probePath: '/access/info' })

    expect(result).toEqual({ kind: 'unreachable' })
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('probes a custom path when probePath is provided', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ status: 200 })
    vi.stubGlobal('fetch', fetchMock)

    const result = await diagnoseHttpEndpoint('http://spoolman.local/', {
      probePath: 'api/v1/info'
    })

    expect(result).toEqual({ kind: 'reachable', status: 200 })
    expect(fetchMock.mock.calls[0][0]).toMatch(/^http:\/\/spoolman\.local\/api\/v1\/info\?t=\d+$/)
  })

  it('returns cancelled when the signal aborts before the cors fetch settles', async () => {
    const controller = new AbortController()

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(
        (_url: string, opts: RequestInit) =>
          new Promise((_resolve, reject) => {
            opts.signal?.addEventListener('abort', () => {
              reject(new DOMException('aborted', 'AbortError'))
            })
          })
      )
    )

    const promise = diagnoseHttpEndpoint('http://printer.local', {
      probePath: '/access/info',
      signal: controller.signal
    })

    controller.abort()

    const result = await promise

    expect(result).toEqual({ kind: 'cancelled' })
  })
})
