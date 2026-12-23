interface TestClient {
  connect(): void
  close(): void
  clearCacheAndRequests(): void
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
