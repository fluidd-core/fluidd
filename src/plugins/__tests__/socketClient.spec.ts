interface TestClient {
  connect(): void
  close(): void
  clearCacheAndRequests(): void
  isAuthProxyLoginRequired(): Promise<boolean>
  emit(
    method: string,
    options: { dispatch?: string; wait?: string; suppressError?: boolean; signal?: AbortSignal }
  ): Promise<unknown>
}

// A static import fails type-check, as it pulls in the whole store
const { WebSocketClient } = await vi.importActual<{
  WebSocketClient: new (options: { store: unknown }) => TestClient
}>('../socketClient')

class FakeWebSocket {
  static readonly OPEN = 1
  static last: FakeWebSocket

  readyState = FakeWebSocket.OPEN
  onopen?: () => void
  onclose?: () => void
  onmessage?: (message: { data: string }) => void
  send = vi.fn<(data: string) => void>()
  close = vi.fn<() => void>()

  constructor() {
    FakeWebSocket.last = this
  }

  respond(response: { result: unknown } | { error: { code: number; message: string } }) {
    const { id } = JSON.parse(this.send.mock.lastCall![0]) as { id: number }

    this.onmessage?.({ data: JSON.stringify({ jsonrpc: '2.0', id, ...response }) })
  }
}

const moonrakerError = (code: number) =>
  JSON.stringify({ error: { code, message: 'Forbidden', traceback: 'Traceback' } })

describe('WebSocketClient.emit', () => {
  const store = {
    state: {
      config: { socketUrl: 'ws://localhost/websocket' },
      socket: { status: 'ready', retry: null, stalled: false }
    },
    dispatch: vi.fn<(type: string, payload?: unknown) => void>(),
    typedDispatch: vi.fn<(type: string, payload?: unknown) => void>(),
    typedCommit: vi.fn<(type: string, payload?: unknown) => void>()
  }

  let client: TestClient
  let connection: FakeWebSocket

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('WebSocket', FakeWebSocket)

    client = new WebSocketClient({ store })
    client.connect()
    connection = FakeWebSocket.last

    vi.clearAllMocks()
  })

  afterEach(() => {
    client.close()

    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  const emit = (signal?: AbortSignal, suppressError?: boolean) =>
    client.emit('server.info', {
      dispatch: 'server/onServerInfo',
      wait: 'test',
      suppressError,
      signal
    })

  it.each([
    ['without a signal', undefined],
    ['with a signal that never aborts', new AbortController().signal]
  ])('resolves with the result %s', async (_, signal) => {
    const promise = emit(signal)

    connection.respond({ result: { klippy_state: 'ready' } })

    await expect(promise).resolves.toEqual({ klippy_state: 'ready' })
    expect(store.typedCommit).toHaveBeenCalledWith('wait/setRemoveWait', 'test')
    expect(store.dispatch).toHaveBeenCalledWith('server/onServerInfo', { klippy_state: 'ready' })
  })

  it('rejects and reports an error without a signal', async () => {
    const promise = emit()
    const error = { code: 400, message: 'Bad request' }

    connection.respond({ error })

    await expect(promise).rejects.toEqual(error)
    expect(store.typedDispatch).toHaveBeenCalledWith('socket/onSocketError', error)
  })

  it('sends nothing when already aborted', async () => {
    const reason = new Error('stop')

    await expect(emit(AbortSignal.abort(reason))).rejects.toBe(reason)
    expect(connection.send).not.toHaveBeenCalled()
    expect(store.typedDispatch).not.toHaveBeenCalled()
  })

  it('rejects on abort, and still handles the late response', async () => {
    const controller = new AbortController()
    const reason = new Error('stop')
    const promise = emit(controller.signal)

    controller.abort(reason)

    await expect(promise).rejects.toBe(reason)
    expect(store.typedCommit).not.toHaveBeenCalledWith('wait/setRemoveWait', 'test')

    connection.respond({ result: { klippy_state: 'ready' } })

    expect(store.typedCommit).toHaveBeenCalledWith('wait/setRemoveWait', 'test')
    expect(store.dispatch).toHaveBeenCalledWith('server/onServerInfo', { klippy_state: 'ready' })
  })

  it.each([
    [400, false, true],
    [400, true, false],
    [503, true, true]
  ])(
    'after an abort, a late %i error with suppressError %s is reported: %s',
    async (code, suppressError, reported) => {
      const controller = new AbortController()
      const promise = emit(controller.signal, suppressError)

      controller.abort()

      await expect(promise).rejects.toBe(controller.signal.reason)

      const error = { code, message: 'Failed' }

      connection.respond({ error })

      expect(store.typedCommit).toHaveBeenCalledWith('wait/setRemoveWait', 'test')
      expect(
        store.typedDispatch.mock.calls.filter(([type]) => type === 'socket/onSocketError')
      ).toEqual(reported ? [['socket/onSocketError', error]] : [])
    }
  )

  it.each([
    ['a response', () => connection.respond({ result: {} })],
    ['an error', () => connection.respond({ error: { code: 400, message: 'Bad request' } })],
    ['a disconnect', () => client.clearCacheAndRequests()]
  ])('removes the abort listener on %s', async (_, settle) => {
    const { signal } = new AbortController()
    const add = vi.spyOn(signal, 'addEventListener')
    const remove = vi.spyOn(signal, 'removeEventListener')
    const promise = emit(signal)

    settle()

    await promise.catch(() => {})
    expect(add).toHaveBeenCalledOnce()
    expect(remove).toHaveBeenCalledExactlyOnceWith('abort', add.mock.lastCall![1])
  })
})

describe('WebSocketClient.isAuthProxyLoginRequired', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const probe = (fetchStub: () => Promise<unknown>) => {
    vi.stubGlobal('fetch', fetchStub)

    const client = new WebSocketClient({
      store: { state: { config: { apiUrl: 'http://localhost' } } }
    })

    return client.isAuthProxyLoginRequired()
  }

  it.each([
    ['a Moonraker response', 200, '{"result":{}}', false],
    ['a Moonraker 403 (host not allowed)', 403, moonrakerError(403), false],
    ['a Moonraker 401', 401, moonrakerError(401), false],
    ['a proxy 401 without a body', 401, null, true],
    ['a proxy 403 with an HTML body', 403, '<html></html>', true],
    ['a proxy 403 with a JSON body', 403, '{"error":{"code":403,"message":"Forbidden"}}', true],
    [
      'a proxy 403 with a null traceback',
      403,
      '{"error":{"code":403,"message":"Forbidden","traceback":null}}',
      true
    ],
    ['a proxy 401 with a null JSON body', 401, 'null', true]
  ])('handles %s', async (_, status, body, expected) => {
    await expect(probe(async () => new Response(body, { status }))).resolves.toBe(expected)
  })

  it('requires a login on a redirect', async () => {
    const response = { type: 'opaqueredirect', status: 0, body: null }

    await expect(probe(async () => response)).resolves.toBe(true)
  })

  it('does not require a login when the probe times out while reading the body', async () => {
    const timeoutController = new AbortController()
    vi.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(timeoutController.signal)

    const response = {
      type: 'basic',
      status: 403,
      body: null,
      json: () => {
        timeoutController.abort()

        return Promise.reject(new DOMException('timed out', 'TimeoutError'))
      }
    }

    await expect(probe(async () => response)).resolves.toBe(false)
  })

  it('does not require a login on a network error', async () => {
    await expect(probe(() => Promise.reject(new TypeError('failed')))).resolves.toBe(false)
  })
})

describe('WebSocketClient auth proxy check', () => {
  const hostNotAllowed = () => new Response(moonrakerError(403), { status: 403 })

  const store = {
    state: {
      config: { socketUrl: 'ws://localhost/websocket', apiUrl: 'http://localhost' },
      socket: { status: 'connecting', retry: null, stalled: false }
    },
    typedDispatch: vi.fn<(type: string, payload?: unknown) => void>(),
    typedCommit: vi.fn<(type: string, payload?: unknown) => void>()
  }

  const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()

  let client: TestClient

  beforeEach(() => {
    vi.useFakeTimers()
    vi.resetAllMocks()
    vi.stubGlobal('WebSocket', FakeWebSocket)
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('document', { hidden: false })
    vi.stubGlobal('navigator', { onLine: true })

    client = new WebSocketClient({ store })
    client.connect()
  })

  afterEach(() => {
    client.close()

    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  const failConnection = async () => {
    FakeWebSocket.last.onclose?.()

    await vi.advanceTimersByTimeAsync(0)
  }

  it('reports a host that is not allowed, and keeps retrying', async () => {
    fetchMock.mockResolvedValueOnce(hostNotAllowed())

    const { last } = FakeWebSocket

    await failConnection()

    expect(store.typedCommit).toHaveBeenCalledWith('socket/setHostNotAllowed', true)
    expect(store.typedDispatch).not.toHaveBeenCalledWith('socket/onSetStatus', 'disconnected')

    await vi.advanceTimersByTimeAsync(2000)

    expect(FakeWebSocket.last).not.toBe(last)
  })

  it('retries without credentials when the browser blocks the first probe', async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(hostNotAllowed())

    await failConnection()

    expect(fetchMock.mock.calls.map(([, init]) => init.credentials)).toEqual(['include', undefined])
    expect(store.typedCommit).toHaveBeenCalledWith('socket/setHostNotAllowed', true)
  })

  it('ignores a proxy answer to the probe without credentials', async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(new Response(null, { status: 401 }))

    await failConnection()

    expect(store.typedCommit).not.toHaveBeenCalledWith('socket/setAuthProxyLoginRequired', true)
    expect(store.typedCommit).toHaveBeenLastCalledWith('socket/setHostNotAllowed', false)
  })

  it('probes again on the next failure, and clears a stale report', async () => {
    fetchMock.mockResolvedValueOnce(hostNotAllowed())

    await failConnection()
    await vi.advanceTimersByTimeAsync(2000)

    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))

    await failConnection()

    expect(store.typedCommit).toHaveBeenLastCalledWith('socket/setHostNotAllowed', false)
  })

  it('probes only once when nothing is found', async () => {
    fetchMock.mockResolvedValue(new Response('{}'))

    await failConnection()
    await vi.advanceTimersByTimeAsync(2000)
    await failConnection()

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
