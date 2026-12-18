import { consola } from 'consola'
import { camelCase, mergeWith } from 'lodash-es'
import type _Vue from 'vue'
import abortSignalAny from '@/util/abort-signal-any'
import type { SocketError } from '@/util/is-socket-error'

export interface SocketStore {
  state: {
    config: {
      apiUrl: string
      socketUrl: string
    }
    socket: {
      status: string
      retry: unknown
      stalled: boolean
    }
  }
  typedDispatch: (type: any, payload?: any, options?: any) => Promise<any> | any
  typedCommit: (type: any, payload?: any, options?: any) => void
  dispatch: (type: string, payload?: any, options?: any) => Promise<any> | any
}

const LOG_PREFIX = '[WEBSOCKET]'

const RETRY_MIN = 1000
const RETRY_MAX = 15_000
const RETRY_JITTER = 0.2
const RETRY_SHOW_AFTER = 5000

const PING_AFTER = 10_000
const DEAD_AFTER = 10_000

const AUTH_REDIRECT_STORAGE_KEY_PREFIX = 'fluidd.authRedirect:'
const AUTH_REDIRECT_WINDOW_MS = 60_000

const getAuthRedirectKey = (apiUrl: string): string => {
  try {
    return `${AUTH_REDIRECT_STORAGE_KEY_PREFIX}${new URL(apiUrl).origin}`
  } catch {
    return `${AUTH_REDIRECT_STORAGE_KEY_PREFIX}${apiUrl.replace(/\/+$/, '')}`
  }
}

const hasRecentAuthRedirect = (apiUrl: string): boolean => {
  try {
    const raw = sessionStorage.getItem(getAuthRedirectKey(apiUrl))
    if (!raw) return false

    const timestamp = Number(raw)
    const elapsed = Date.now() - timestamp
    return Number.isFinite(timestamp) && elapsed >= 0 && elapsed < AUTH_REDIRECT_WINDOW_MS
  } catch {
    // Disable auto-redirect when sessionStorage is unavailable so restricted
    // browsers cannot enter an unbounded redirect loop.
    return true
  }
}

const recordAuthRedirect = (apiUrl: string): boolean => {
  try {
    sessionStorage.setItem(getAuthRedirectKey(apiUrl), String(Date.now()))
    return true
  } catch {
    return false
  }
}

const clearAuthRedirect = (apiUrl: string): void => {
  try {
    sessionStorage.removeItem(getAuthRedirectKey(apiUrl))
  } catch {
    // ignore storage errors
  }
}

const validateAuthLoginUrl = (loginUrl: string, baseUrl: string): string | null => {
  try {
    const currentHref = window.location.href
    const before = new URL(loginUrl, baseUrl)
    const target = loginUrl.replace(/\{return_url\}/g, encodeURIComponent(currentHref))
    const after = new URL(target, baseUrl)

    if (before.origin !== after.origin || before.pathname !== after.pathname) {
      return null
    }

    if (after.username || after.password) {
      return null
    }

    if (window.location.protocol === 'https:') {
      if (after.protocol !== 'https:') return null
    } else if (after.protocol !== 'http:' && after.protocol !== 'https:') {
      return null
    }

    return after.href
  } catch {
    return null
  }
}

// Arrays are replaced, not merged index by index
const mergeCustomizer = (dest: unknown, src: unknown) => (Array.isArray(dest) ? src : undefined)

const retryDelay = (attempt: number): number => {
  const base = RETRY_MIN * 2 ** Math.min(attempt, 16)

  return Math.min(RETRY_MAX, Math.round(base * (1 + RETRY_JITTER * (2 * Math.random() - 1))))
}

// A 5xx is never suppressible — a 503 drives klippy recovery in socket/onSocketError.
const shouldSuppressError = (
  error: SocketError,
  suppressError: SuppressError | undefined
): boolean => {
  if (error.code >= 500) {
    return false
  }

  if (typeof suppressError !== 'function') {
    return suppressError === true
  }

  try {
    return suppressError(error)
  } catch (predicateError) {
    consola.error(`${LOG_PREFIX} suppressError predicate threw`, predicateError)

    return false
  }
}

export class WebSocketClient {
  private connection: WebSocket | null = null
  private requests = new Map<number, Request>()
  private requestId = 0
  private store: SocketStore
  private onRedirect: (url: string) => void
  private cache: CachedParams | null = null
  private retryCount = 0
  private authCheckedThisOutage = false
  private authAbortController: AbortController | null = null
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null
  private silenceTimeout: ReturnType<typeof setTimeout> | null = null

  constructor(options: SocketPluginOptions) {
    this.store = options.store
    this.onRedirect = options.onRedirect ?? ((url: string) => window.location.assign(url))
  }

  clearAuthRedirectCooldown() {
    const apiUrl = this.store.state.config.apiUrl
    if (apiUrl) {
      clearAuthRedirect(apiUrl)
    }
  }

  private abortAuthCheck() {
    this.authAbortController?.abort()
    this.authAbortController = null
  }

  close() {
    this.abortAuthCheck()

    this.clearReconnectTimer()

    this.clearSilenceTimer()

    if (this.connection) {
      this.clearCacheAndRequests()
      this.connection.onopen = null
      this.connection.onmessage = null
      this.connection.onerror = null
      this.connection.onclose = null
      this.connection.close()
    }
  }

  connect() {
    this.clearReconnectTimer()

    this.retryCount = 0
    this.authCheckedThisOutage = false
    this.store.typedCommit('socket/setExternalAuthUrl', null)

    this.openSocket()
  }

  retryNow() {
    if (this.reconnectTimeout !== null || this.store.state.socket.retry !== null) {
      this.connect()
    }
  }

  private openSocket() {
    this.abortAuthCheck()
    this.clearCacheAndRequests()

    try {
      const url = this.store.state.config.socketUrl

      if (!url) {
        this.store.typedDispatch('socket/onSetStatus', 'disconnected')
        return
      }

      this.store.typedDispatch('socket/onSetStatus', 'connecting')
      const connection = new WebSocket(url)
      this.connection = connection

      this.armDeadTimer()

      connection.onopen = () => {
        if (this.connection !== connection) return

        const apiUrl = this.store.state.config.apiUrl
        if (apiUrl) {
          clearAuthRedirect(apiUrl)
        }

        this.authCheckedThisOutage = false
        this.store.typedCommit('socket/setExternalAuthUrl', null)
        this.retryCount = 0
        this.armPingTimer()
        this.store.typedDispatch('socket/onSetStatus', 'identifying')
      }

      connection.onclose = event => {
        if (this.connection !== connection) return

        consola.debug(`${LOG_PREFIX} Connection closed:`, event)
        this.handleClose()
      }

      connection.onerror = event => {
        if (this.connection !== connection) return

        consola.error(`${LOG_PREFIX} Connection error:`, event)
      }

      connection.onmessage = message => {
        if (this.connection !== connection) return

        this.armPingTimer()

        // Parse the data packet.
        const socketResponse = JSON.parse(message.data) as SocketResponse

        if ('id' in socketResponse) {
          const request = this.requests.get(socketResponse.id)

          this.requests.delete(socketResponse.id)

          // Remove a wait if defined.
          if (request?.wait?.length) {
            this.store.typedCommit('wait/setRemoveWait', request.wait)
          }

          if ('error' in socketResponse) {
            // Is it in error?
            if (request) {
              Object.defineProperty(socketResponse.error, '__request__', {
                enumerable: false,
                value: request
              })

              if (request.onRejected) {
                request.onRejected(socketResponse.error)
              }
            }

            consola.debug(`${LOG_PREFIX} Response error:`, socketResponse.error)

            if (!shouldSuppressError(socketResponse.error, request?.suppressError)) {
              this.store.typedDispatch('socket/onSocketError', socketResponse.error)
            }

            return
          }

          if (request) {
            // these are specific answers to a request we've made.
            // Build the response, including a non-enumerable ref of the original request.
            const result =
              typeof socketResponse.result === 'string'
                ? { result: socketResponse.result }
                : socketResponse.result

            Object.defineProperty(result, '__request__', { enumerable: false, value: request })

            consola.debug(`${LOG_PREFIX} Response:`, result)

            if (request.dispatch) {
              this.store.dispatch(request.dispatch, result)
            }

            if (request.onFulfilled) {
              // Unchecked: trusted to match the method's result
              request.onFulfilled(socketResponse.result)
            }
          }

          return
        }

        // These are socket notifications (i.e., no specific request was made..)
        if (socketResponse.method !== 'notify_status_update') {
          // Normally, we let notifications through with no cache...
          this.store.dispatch(
            `socket/${camelCase(socketResponse.method)}`,
            socketResponse.params?.[0]
          )
        } else {
          // ...However, status notifications come through thick and fast,
          // so we cache these and send them through every second.
          const [params, eventtime] = socketResponse.params

          if (!this.cache) {
            // First status update since connecting, send it immediately
            this.store.typedDispatch('socket/notifyStatusUpdate', params)

            this.cache = { eventtime, params: {} }
          } else if (eventtime - this.cache.eventtime >= 1) {
            // A second or more has passed, so flush the cache
            mergeWith(this.cache.params, params, mergeCustomizer)

            this.store.typedDispatch('socket/notifyStatusUpdate', this.cache.params)

            this.cache = { eventtime, params: {} }
          } else {
            // motion_report bypasses the cache and is sent immediately
            const { motion_report, ...otherParams } = params

            if (motion_report != null) {
              this.store.typedDispatch(
                'printer/onFastNotifyStatusUpdate',
                { motion_report },
                { root: true }
              )
            }

            mergeWith(this.cache.params, otherParams, mergeCustomizer)
          }
        }
      }
    } catch (error: unknown) {
      consola.error(`${LOG_PREFIX} Failed to open WebSocket:`, error)
      this.handleClose()
    }
  }

  private async checkAuthRedirect(): Promise<boolean> {
    const apiUrl = this.store.state.config.apiUrl
    if (!apiUrl) {
      this.authCheckedThisOutage = true
      return false
    }

    if (window.location.protocol === 'https:' && apiUrl.startsWith('http://')) {
      this.authCheckedThisOutage = true
      return false
    }

    this.abortAuthCheck()
    const controller = new AbortController()
    this.authAbortController = controller

    try {
      const baseUrl = apiUrl.replace(/\/+$/, '')
      const signal = abortSignalAny([controller.signal, AbortSignal.timeout(3000)])
      const response = await fetch(`${baseUrl}/server/info`, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
        signal
      })

      if (controller.signal.aborted) return true

      this.authCheckedThisOutage = true

      if (response.status === 401) {
        const loginUrl = response.headers.get('X-Auth-Login-Url')
        const validatedUrl = loginUrl
          ? validateAuthLoginUrl(loginUrl, response.url || baseUrl)
          : null
        if (validatedUrl) {
          this.store.typedCommit('socket/setExternalAuthUrl', validatedUrl)

          if (document.hidden) {
            consola.debug(`${LOG_PREFIX} Deferring auth redirect while tab is hidden`)
          } else if (hasRecentAuthRedirect(apiUrl)) {
            consola.warn(
              `${LOG_PREFIX} Skipping auth redirect: recent redirect attempt did not succeed`
            )
          } else if (recordAuthRedirect(apiUrl)) {
            this.onRedirect(validatedUrl)
          }
        }
      }
    } catch {
      if (controller.signal.aborted) return true
      // Printer unreachable or CORS error — normal reconnect loop handles it.
    } finally {
      if (this.authAbortController === controller) {
        this.authAbortController = null
      }
    }

    return false
  }

  private async handleClose() {
    // If the socket is already marked disconnected, there is nothing left to do.
    if (this.store.state.socket.status === 'disconnected') return

    this.clearSilenceTimer()
    this.clearCacheAndRequests()
    this.connection = null

    this.store.typedDispatch('socket/onSetStatus', 'connecting')

    if (!this.authCheckedThisOutage) {
      const cancelled = await this.checkAuthRedirect()

      if (
        cancelled ||
        this.store.state.socket.status === 'disconnected' ||
        this.connection !== null ||
        this.reconnectTimeout !== null
      ) {
        return
      }
    }

    const delay = retryDelay(this.retryCount)

    this.retryCount += 1

    if (delay >= RETRY_SHOW_AFTER) {
      this.store.typedCommit('socket/setRetry', { at: Date.now() + delay })
    }

    this.reconnectTimeout = setTimeout(() => {
      this.clearReconnectTimer()

      if (document.hidden || !navigator.onLine) {
        this.store.typedCommit('socket/setRetry', { held: true })
      } else {
        this.openSocket()
      }
    }, delay)
  }

  private clearReconnectTimer() {
    if (this.reconnectTimeout !== null) {
      clearTimeout(this.reconnectTimeout)
      this.reconnectTimeout = null
    }

    if (this.store.state.socket.retry !== null) {
      this.store.typedCommit('socket/setRetry', null)
    }
  }

  private armPingTimer() {
    this.clearSilenceTimer()

    this.silenceTimeout = setTimeout(() => {
      consola.debug(`${LOG_PREFIX} No message for ${PING_AFTER} ms`)

      this.emit('server.info', { suppressError: true }).catch(() => {})

      this.armDeadTimer()

      this.store.typedCommit('socket/setStalled', true)
    }, PING_AFTER)
  }

  private armDeadTimer() {
    this.clearSilenceTimer()

    this.silenceTimeout = setTimeout(() => {
      const connection = this.connection

      consola.debug(`${LOG_PREFIX} No response for ${DEAD_AFTER} ms, replacing the connection`)

      this.handleClose()

      connection?.close()
    }, DEAD_AFTER)
  }

  private clearSilenceTimer() {
    if (this.silenceTimeout !== null) {
      clearTimeout(this.silenceTimeout)
      this.silenceTimeout = null
    }

    if (this.store.state.socket.stalled) {
      this.store.typedCommit('socket/setStalled', false)
    }
  }

  /**
   * Sends data TO the socket
   */
  emit<M extends Moonraker.Method, R extends Moonraker.MethodResult<M> = Moonraker.MethodResult<M>>(
    method: M,
    options: EmitOptions<M>
  ) {
    return new Promise<R>((resolve, reject) => {
      try {
        const { wait, params, dispatch, suppressError } = options

        // Any non-'disconnected' state is eligible to emit; physical readiness
        // is enforced by the readyState check below.
        if (this.store.state.socket.status === 'disconnected') {
          consola.debug(`${LOG_PREFIX} Socket emit denied, disconnected:`, method, options)

          throw new Error('Socket is disconnected')
        }

        if (this.connection?.readyState === WebSocket.OPEN) {
          this.requestId = (this.requestId + 1) % 90_000

          const id = this.requestId + 10_000

          const packet: SocketRequest<M> = {
            id,
            method,
            jsonrpc: '2.0'
          }

          if (params) {
            packet.params = params
          }

          const request: Request<EmitOptions<M>['params'], R> = {
            id,
            dispatch,
            params,
            wait,
            suppressError,
            onFulfilled: resolve,
            onRejected: reject
          }

          if (wait) {
            this.store.typedDispatch('wait/addWait', wait)
          }

          this.requests.set(id, request)
          this.connection.send(JSON.stringify(packet))
        } else {
          consola.debug(
            `${LOG_PREFIX} Not ready, or closed.`,
            method,
            options,
            this.connection?.readyState
          )

          throw new Error('Socket is not ready or closed')
        }
      } catch (error) {
        reject(error)
      }
    })
  }

  clearCacheAndRequests() {
    this.cache = null

    for (const request of this.requests.values()) {
      if (request.onRejected) {
        request.onRejected(new Error('Socket disconnected'))
      }
    }

    this.requests.clear()
  }
}

export const SocketPlugin = {
  install(Vue: typeof _Vue, options?: SocketPluginOptions) {
    if (options?.store == null) {
      throw new Error('options required')
    }

    const socket = new WebSocketClient(options)
    Vue.prototype.$socket = socket
    Vue.$socket = socket

    window.addEventListener('online', () => socket.retryNow())

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        socket.retryNow()
      }
    })
  }
}

declare module 'vue/types/vue' {
  interface Vue {
    $socket: WebSocketClient
  }

  interface VueConstructor {
    $socket: WebSocketClient
  }
}

interface SocketPluginOptions {
  store: SocketStore
  onRedirect?: (url: string) => void
}

export type SuppressError = boolean | ((error: SocketError) => boolean)

export interface RequestOptions {
  dispatch?: string
  wait?: string
  suppressError?: SuppressError
}

// skipLibCheck hides .d.ts errors, so validate the Methods shape here
type AssertMethods<T extends Record<keyof T, { params: unknown; result: unknown }>> = T
export type CheckedMethods = AssertMethods<Moonraker.Methods>

type AssertNotifications<T extends Record<keyof T, [unknown, ...unknown[]] | undefined>> = T
export type CheckedNotifications = AssertNotifications<Moonraker.Notifications>

type RequestParams<M extends Moonraker.Method> =
  object extends Moonraker.MethodParams<M>
    ? Moonraker.MethodParams<M> | undefined
    : Moonraker.MethodParams<M>

export type EmitOptions<M extends Moonraker.Method> = RequestOptions &
  (undefined extends RequestParams<M>
    ? { params?: RequestParams<M> }
    : { params: RequestParams<M> })

interface Request<P = unknown, R = unknown> {
  id: number
  dispatch?: string
  params: P
  wait?: string
  suppressError?: SuppressError
  // Method syntax (bivariant) so any Request<P, R> fits in `requests`
  onFulfilled(value: R): void
  onRejected: (reason?: unknown) => void
}

// String results are dispatched as `{ result }`
type DispatchedResult<R> = R extends string ? { result: R } : R

export type ObjectWithRequest<M extends Moonraker.Method> = DispatchedResult<
  Moonraker.MethodResult<M>
> & {
  __request__: Request<RequestParams<M>, Moonraker.MethodResult<M>>
}

interface SocketRequest<M extends Moonraker.Method> {
  jsonrpc: '2.0'
  id: number
  method: M
  params?: RequestParams<M>
}

interface SocketResponseBase {
  jsonrpc: string // always available
}

interface SocketApiResponse extends SocketResponseBase {
  id: number
  result: string | Record<string, any>
}

interface SocketApiErrorResponse extends SocketResponseBase {
  id: number
  error: SocketError
}

type SocketNotificationResponse = {
  [N in Moonraker.Notification]: SocketResponseBase & {
    method: N
    params: Moonraker.Notifications[N]
  }
}[Moonraker.Notification]

type SocketResponse = SocketApiResponse | SocketApiErrorResponse | SocketNotificationResponse

interface CachedParams {
  eventtime: number // Klipper's eventtime, in seconds
  params: Record<string, any>
}
