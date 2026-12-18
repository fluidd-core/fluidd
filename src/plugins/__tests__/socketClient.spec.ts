// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://fluidd.home.ressukka.net/#/home" }
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { WebSocketClient, type SocketStore } from '../socketClient'

class MockWebSocket {
  static readonly OPEN = 1
  readyState = 0
  onopen: (() => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  close = vi.fn()
  send = vi.fn()
}

const createMockStore = (overrides?: { apiUrl?: string; socketUrl?: string; status?: string }) => {
  const state = {
    config: {
      apiUrl: overrides?.apiUrl ?? 'https://bluev2.home.ressukka.net',
      socketUrl: overrides?.socketUrl ?? 'wss://bluev2.home.ressukka.net/websocket'
    },
    socket: {
      status: overrides?.status ?? 'connecting',
      retry: null,
      stalled: false
    }
  }

  return {
    state,
    typedDispatch: vi.fn((action: string, payload?: unknown) => {
      if (action === 'socket/onSetStatus' && typeof payload === 'string') {
        state.socket.status = payload
      }
    }),
    typedCommit: vi.fn(),
    dispatch: vi.fn()
  } as unknown as SocketStore
}

describe('WebSocketClient auth redirect', () => {
  let lastSocket: MockWebSocket | null = null
  let assignMock: ReturnType<typeof vi.fn<(url: string) => void>>
  let fetchMock: ReturnType<typeof vi.fn>

  const trackSocket = (socket: MockWebSocket) => {
    lastSocket = socket
  }

  beforeEach(() => {
    sessionStorage.clear()
    lastSocket = null

    class StubWebSocket extends MockWebSocket {
      constructor() {
        super()
        trackSocket(this)
      }
    }
    vi.stubGlobal('WebSocket', StubWebSocket)

    assignMock = vi.fn<(url: string) => void>()

    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('redirects to X-Auth-Login-Url with encoded return_url on 401 during initial connect', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 401,
        headers: {
          'X-Auth-Login-Url': 'https://auth.home.ressukka.net/oauth2/dex?redirect_url={return_url}'
        }
      })
    )

    const store = createMockStore()
    const client = new WebSocketClient({ store, onRedirect: assignMock })
    client.connect()

    lastSocket?.onclose?.(new CloseEvent('close'))
    await vi.waitFor(() => {
      expect(assignMock).toHaveBeenCalledTimes(1)
    })

    expect(fetchMock).toHaveBeenCalledWith(
      'https://bluev2.home.ressukka.net/server/info',
      expect.objectContaining({
        credentials: 'include',
        headers: { Accept: 'application/json' }
      })
    )
    expect(assignMock).toHaveBeenCalledWith(
      'https://auth.home.ressukka.net/oauth2/dex?redirect_url=https%3A%2F%2Ffluidd.home.ressukka.net%2F%23%2Fhome'
    )

    client.close()
  })

  it('strips trailing slashes from apiUrl when fetching /server/info', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }))

    const store = createMockStore({ apiUrl: 'https://bluev2.home.ressukka.net///' })
    const client = new WebSocketClient({ store, onRedirect: assignMock })
    client.connect()

    lastSocket?.onclose?.(new CloseEvent('close'))
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    expect(fetchMock).toHaveBeenCalledWith(
      'https://bluev2.home.ressukka.net/server/info',
      expect.any(Object)
    )

    client.close()
  })

  it('does not redirect when 401 lacks X-Auth-Login-Url or response is 200', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }))

    const store = createMockStore()
    const client = new WebSocketClient({ store, onRedirect: assignMock })
    client.connect()

    lastSocket?.onclose?.(new CloseEvent('close'))
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
    expect(assignMock).not.toHaveBeenCalled()

    client.close()
  })

  it('ignores non-http(s) X-Auth-Login-Url schemes', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 401,
        headers: {
          'X-Auth-Login-Url': 'javascript:alert(1)'
        }
      })
    )

    const store = createMockStore()
    const client = new WebSocketClient({ store, onRedirect: assignMock })
    client.connect()

    lastSocket?.onclose?.(new CloseEvent('close'))
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
    expect(assignMock).not.toHaveBeenCalled()

    client.close()
  })

  it('handles fetch errors gracefully without throwing or redirecting', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))

    const store = createMockStore()
    const client = new WebSocketClient({ store, onRedirect: assignMock })
    client.connect()

    lastSocket?.onclose?.(new CloseEvent('close'))
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
    expect(assignMock).not.toHaveBeenCalled()

    client.close()
  })

  it('does not check auth redirect on subsequent reconnect attempts', async () => {
    vi.useFakeTimers()
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }))

    const store = createMockStore()
    const client = new WebSocketClient({ store, onRedirect: assignMock })
    client.connect()

    // First close (retryCount === 0) triggers checkAuthRedirect
    lastSocket?.onclose?.(new CloseEvent('close'))
    await Promise.resolve()
    await Promise.resolve()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    // Advance timer to trigger reconnect (retryCount === 1)
    await vi.advanceTimersByTimeAsync(20_000)
    lastSocket?.onclose?.(new CloseEvent('close'))

    await Promise.resolve()
    await Promise.resolve()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    client.close()
  })

  it('prevents redirect loop when returning from auth and still failing within window', async () => {
    vi.useFakeTimers()
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        new Response(null, {
          status: 401,
          headers: {
            'X-Auth-Login-Url':
              'https://auth.home.ressukka.net/oauth2/dex?redirect_url={return_url}'
          }
        })
      )
    )

    const store1 = createMockStore()
    const client1 = new WebSocketClient({ store: store1, onRedirect: assignMock })
    client1.connect()
    lastSocket?.onclose?.(new CloseEvent('close'))
    await vi.waitFor(() => {
      expect(assignMock).toHaveBeenCalledTimes(1)
    })
    client1.close()

    // Simulate page reload after returning from auth within 60s
    await vi.advanceTimersByTimeAsync(5000)
    const store2 = createMockStore()
    const client2 = new WebSocketClient({ store: store2, onRedirect: assignMock })
    client2.connect()
    lastSocket?.onclose?.(new CloseEvent('close'))
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2)
    })

    expect(assignMock).toHaveBeenCalledTimes(1)
    expect(store2.typedCommit).toHaveBeenCalledWith(
      'socket/setExternalAuthUrl',
      'https://auth.home.ressukka.net/oauth2/dex?redirect_url=https%3A%2F%2Ffluidd.home.ressukka.net%2F%23%2Fhome'
    )
    client2.close()
  })

  it('allows auth redirect again after the cooldown window expires', async () => {
    vi.useFakeTimers()
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        new Response(null, {
          status: 401,
          headers: {
            'X-Auth-Login-Url':
              'https://auth.home.ressukka.net/oauth2/dex?redirect_url={return_url}'
          }
        })
      )
    )

    const store1 = createMockStore()
    const client1 = new WebSocketClient({ store: store1, onRedirect: assignMock })
    client1.connect()
    lastSocket?.onclose?.(new CloseEvent('close'))
    await Promise.resolve()
    await Promise.resolve()
    expect(assignMock).toHaveBeenCalledTimes(1)
    client1.close()

    // Advance past 60s cooldown window
    await vi.advanceTimersByTimeAsync(60_000)
    const store2 = createMockStore()
    const client2 = new WebSocketClient({ store: store2, onRedirect: assignMock })
    client2.connect()
    lastSocket?.onclose?.(new CloseEvent('close'))
    await Promise.resolve()
    await Promise.resolve()

    expect(assignMock).toHaveBeenCalledTimes(2)
    client2.close()
  })

  it('clears the redirect guard once a WebSocket connection opens', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        new Response(null, {
          status: 401,
          headers: {
            'X-Auth-Login-Url':
              'https://auth.home.ressukka.net/oauth2/dex?redirect_url={return_url}'
          }
        })
      )
    )

    const store1 = createMockStore()
    const client1 = new WebSocketClient({ store: store1, onRedirect: assignMock })
    client1.connect()
    lastSocket?.onclose?.(new CloseEvent('close'))
    await vi.waitFor(() => {
      expect(assignMock).toHaveBeenCalledTimes(1)
    })
    client1.close()

    // Simulate returning from auth and successfully opening WebSocket
    const store2 = createMockStore()
    const client2 = new WebSocketClient({ store: store2, onRedirect: assignMock })
    client2.connect()
    lastSocket?.onopen?.()
    client2.close()

    // Subsequent 401 should redirect again because onopen cleared the guard
    const store3 = createMockStore()
    const client3 = new WebSocketClient({ store: store3, onRedirect: assignMock })
    client3.connect()
    lastSocket?.onclose?.(new CloseEvent('close'))
    await vi.waitFor(() => {
      expect(assignMock).toHaveBeenCalledTimes(2)
    })
    client3.close()
  })

  it('checks auth redirect on mid-session expiry after onopen', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 401,
        headers: {
          'X-Auth-Login-Url': 'https://auth.home.ressukka.net/oauth2/dex?redirect_url={return_url}'
        }
      })
    )

    const store = createMockStore()
    const client = new WebSocketClient({ store, onRedirect: assignMock })
    client.connect()

    lastSocket?.onopen?.()
    store.state.socket.status = 'ready'

    lastSocket?.onclose?.(new CloseEvent('close'))
    await vi.waitFor(() => {
      expect(assignMock).toHaveBeenCalledTimes(1)
    })

    client.close()
  })

  it('cancels in-flight auth probe when close() is called', async () => {
    vi.useFakeTimers()
    let capturedSignal: AbortSignal | undefined
    fetchMock.mockImplementation((_url: string, init?: RequestInit) => {
      capturedSignal = init?.signal ?? undefined
      return new Promise((_resolve, reject) => {
        capturedSignal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'))
        })
      })
    })

    const store = createMockStore()
    const client = new WebSocketClient({ store, onRedirect: assignMock })
    client.connect()

    lastSocket?.onclose?.(new CloseEvent('close'))
    expect(capturedSignal?.aborted).toBe(false)

    client.close()
    expect(capturedSignal?.aborted).toBe(true)

    await Promise.resolve()
    await Promise.resolve()
    expect(assignMock).not.toHaveBeenCalled()
  })

  it('rejects protocol downgrade, userinfo, and path-modifying {return_url}', async () => {
    const invalidUrls = [
      'http://auth.home.ressukka.net/login?redirect_url={return_url}',
      'https://user:pass@auth.home.ressukka.net/login?redirect_url={return_url}',
      'https://auth.home.ressukka.net/{return_url}'
    ]

    for (const loginUrl of invalidUrls) {
      fetchMock.mockResolvedValueOnce(
        new Response(null, {
          status: 401,
          headers: { 'X-Auth-Login-Url': loginUrl }
        })
      )

      const store = createMockStore()
      const client = new WebSocketClient({ store, onRedirect: assignMock })
      client.connect()
      lastSocket?.onclose?.(new CloseEvent('close'))

      await vi.waitFor(() => {
        expect(fetchMock).toHaveBeenCalled()
      })
      expect(assignMock).not.toHaveBeenCalled()
      expect(store.typedCommit).not.toHaveBeenCalledWith(
        'socket/setExternalAuthUrl',
        expect.any(String)
      )
      client.close()
    }
  })

  it('skips /server/info probe for mixed-content http:// apiUrl on https:// page', async () => {
    const store = createMockStore({
      apiUrl: 'http://printer.local',
      socketUrl: 'ws://printer.local/websocket'
    })
    const client = new WebSocketClient({ store, onRedirect: assignMock })
    client.connect()

    lastSocket?.onclose?.(new CloseEvent('close'))
    await Promise.resolve()
    await Promise.resolve()

    expect(fetchMock).not.toHaveBeenCalled()
    expect(assignMock).not.toHaveBeenCalled()
    client.close()
  })

  it('does not treat future sessionStorage timestamp (elapsed < 0) as active cooldown', async () => {
    sessionStorage.setItem(
      'fluidd.authRedirect:https://bluev2.home.ressukka.net',
      String(Date.now() + 60_000)
    )
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 401,
        headers: {
          'X-Auth-Login-Url': 'https://auth.home.ressukka.net/oauth2/dex?redirect_url={return_url}'
        }
      })
    )

    const store = createMockStore()
    const client = new WebSocketClient({ store, onRedirect: assignMock })
    client.connect()

    lastSocket?.onclose?.(new CloseEvent('close'))
    await vi.waitFor(() => {
      expect(assignMock).toHaveBeenCalledTimes(1)
    })
    client.close()
  })

  it('disables auto-redirect when sessionStorage throws but still sets externalAuthUrl', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 401,
        headers: {
          'X-Auth-Login-Url': 'https://auth.home.ressukka.net/oauth2/dex?redirect_url={return_url}'
        }
      })
    )

    const store = createMockStore()
    const client = new WebSocketClient({ store, onRedirect: assignMock })
    client.connect()

    lastSocket?.onclose?.(new CloseEvent('close'))
    await vi.waitFor(() => {
      expect(store.typedCommit).toHaveBeenCalledWith(
        'socket/setExternalAuthUrl',
        'https://auth.home.ressukka.net/oauth2/dex?redirect_url=https%3A%2F%2Ffluidd.home.ressukka.net%2F%23%2Fhome'
      )
    })
    expect(assignMock).not.toHaveBeenCalled()
    client.close()
  })

  it('clears externalAuthUrl on onopen and supports clearAuthRedirectCooldown()', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 401,
        headers: {
          'X-Auth-Login-Url': 'https://auth.home.ressukka.net/oauth2/dex?redirect_url={return_url}'
        }
      })
    )

    const store = createMockStore()
    const client = new WebSocketClient({ store, onRedirect: assignMock })
    client.connect()
    lastSocket?.onclose?.(new CloseEvent('close'))

    await vi.waitFor(() => {
      expect(assignMock).toHaveBeenCalledTimes(1)
    })
    expect(
      sessionStorage.getItem('fluidd.authRedirect:https://bluev2.home.ressukka.net')
    ).not.toBeNull()

    client.clearAuthRedirectCooldown()
    expect(
      sessionStorage.getItem('fluidd.authRedirect:https://bluev2.home.ressukka.net')
    ).toBeNull()

    lastSocket?.onopen?.()
    expect(store.typedCommit).toHaveBeenCalledWith('socket/setExternalAuthUrl', null)
    client.close()
  })

  it('resolves relative X-Auth-Login-Url against response/API URL on cross-origin endpoint', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 401,
        headers: {
          'X-Auth-Login-Url': '/oauth2/start?rd={return_url}'
        }
      })
    )

    const store = createMockStore({ apiUrl: 'https://printer.example.com' })
    const client = new WebSocketClient({ store, onRedirect: assignMock })
    client.connect()

    lastSocket?.onclose?.(new CloseEvent('close'))

    await vi.waitFor(() => {
      expect(assignMock).toHaveBeenCalledWith(
        `https://printer.example.com/oauth2/start?rd=${encodeURIComponent(window.location.href)}`
      )
    })

    client.close()
  })

  it('retries auth probe on subsequent reconnect after transient fetch error', async () => {
    vi.useFakeTimers()
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce(
      new Response(null, {
        status: 401,
        headers: {
          'X-Auth-Login-Url': 'https://auth.home.ressukka.net/oauth2/dex?redirect_url={return_url}'
        }
      })
    )

    const store = createMockStore()
    const client = new WebSocketClient({ store, onRedirect: assignMock })
    client.connect()

    // First close fails with network error (inconclusive)
    lastSocket?.onclose?.(new CloseEvent('close'))
    await Promise.resolve()
    await Promise.resolve()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(assignMock).not.toHaveBeenCalled()

    // Reconnect attempt fails and probes again, now receiving 401
    await vi.advanceTimersByTimeAsync(20_000)
    lastSocket?.onclose?.(new CloseEvent('close'))

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2)
      expect(assignMock).toHaveBeenCalledTimes(1)
    })

    client.close()
  })
})
