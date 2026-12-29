import webSocketWrapper from '../web-socket-wrapper'

class FakeWebSocket {
  static readonly CONNECTING = 0
  static readonly OPEN = 1
  static readonly CLOSING = 2
  static instances: FakeWebSocket[] = []

  readyState = FakeWebSocket.CONNECTING
  onopen?: (event: object) => void
  onerror?: (event: object) => void
  onclose?: (event: { code: number; reason: string }) => void
  close = vi.fn<(code?: number, reason?: string) => void>(() => {
    this.readyState = FakeWebSocket.CLOSING
  })

  constructor(readonly url: string) {
    FakeWebSocket.instances.push(this)
  }
}

const url = 'ws://printer.local/websocket'

describe('webSocketWrapper', () => {
  beforeEach(() => {
    FakeWebSocket.instances = []
    vi.stubGlobal('WebSocket', FakeWebSocket)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('returns ok and closes the socket once it opens', async () => {
    const promise = webSocketWrapper(url)
    const [socket] = FakeWebSocket.instances

    expect(socket.url).toBe(url)

    socket.onopen?.({})

    await expect(promise).resolves.toEqual({ ok: true })
    expect(socket.close).toHaveBeenCalledWith(1000, 'probe complete')
  })

  it('keeps the ok result when the socket closes or the signal aborts later', async () => {
    const controller = new AbortController()
    const promise = webSocketWrapper(url, { signal: controller.signal })
    const [socket] = FakeWebSocket.instances

    socket.onopen?.({})
    socket.onclose?.({ code: 1000, reason: '' })
    controller.abort()

    await expect(promise).resolves.toEqual({ ok: true })
  })

  it.each([
    ['without a reason', '', 'Connection closed before opening (code 1006).'],
    ['with a reason', 'Refused', 'Connection closed before opening: Refused (code 1006)']
  ])('returns an error when the socket closes %s', async (_, reason, message) => {
    const promise = webSocketWrapper(url)
    const [socket] = FakeWebSocket.instances

    socket.onerror?.({})
    socket.onclose?.({ code: 1006, reason })

    await expect(promise).resolves.toEqual({ ok: false, reason: 'error', message })
  })

  it('returns an error when the socket cannot be created', async () => {
    vi.stubGlobal(
      'WebSocket',
      vi.fn(function () {
        throw new SyntaxError('Invalid URL')
      })
    )

    await expect(webSocketWrapper('invalid')).resolves.toEqual({
      ok: false,
      reason: 'error',
      message: 'Invalid URL'
    })
  })

  it('returns timeout and closes the socket when the timeout fires', async () => {
    const timeoutController = new AbortController()
    const timeoutSpy = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeoutController.signal)

    const promise = webSocketWrapper(url, {
      timeout: 3000,
      signal: new AbortController().signal
    })
    const [socket] = FakeWebSocket.instances

    timeoutController.abort(new DOMException('timed out', 'TimeoutError'))
    socket.onclose?.({ code: 1006, reason: '' })

    await expect(promise).resolves.toEqual({ ok: false, reason: 'timeout', message: 'timed out' })
    expect(timeoutSpy).toHaveBeenCalledWith(3000)
    expect(socket.close).toHaveBeenCalled()
  })

  it.each([
    ['an error', new Error('stop'), 'stop'],
    ['another value', 'stop', 'Check was cancelled via AbortSignal.']
  ])('returns cancelled when the signal aborts with %s', async (_, reason, message) => {
    const controller = new AbortController()
    const promise = webSocketWrapper(url, { timeout: 3000, signal: controller.signal })
    const [socket] = FakeWebSocket.instances

    controller.abort(reason)
    socket.onclose?.({ code: 1006, reason: '' })

    await expect(promise).resolves.toEqual({ ok: false, reason: 'cancelled', message })
    expect(socket.close).toHaveBeenCalled()
  })

  it('opens no socket when already aborted', async () => {
    const signal = AbortSignal.abort(new Error('stop'))

    await expect(webSocketWrapper(url, { signal })).resolves.toEqual({
      ok: false,
      reason: 'cancelled',
      message: 'stop'
    })
    expect(FakeWebSocket.instances).toHaveLength(0)
  })
})
