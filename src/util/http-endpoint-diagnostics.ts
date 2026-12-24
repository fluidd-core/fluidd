import consola from 'consola'
import abortSignalAny from './abort-signal-any'
import { isMoonrakerErrorResponse } from './is-moonraker-error'

export type HttpDiagnosticResult =
  | { kind: 'mixed-content' }
  | { kind: 'cors' }
  | { kind: 'reachable'; status: number }
  | { kind: 'auth-proxy' }
  | { kind: 'host-not-allowed' }
  | { kind: 'unexpected-response'; status: number }
  | { kind: 'unreachable' }
  | { kind: 'cancelled' }

export interface DiagnoseOptions {
  timeout?: number
  signal?: AbortSignal
  // A path the service never requires a login for
  probePath: string
  isExpectedResponse?: (response: Response) => Promise<boolean>
}

const diagnoseHttpEndpoint = async (
  apiUrl: string,
  options: DiagnoseOptions
): Promise<HttpDiagnosticResult> => {
  const debug = (message: string, ...args: unknown[]) =>
    consola.debug(`[diagnoseHttpEndpoint] ${apiUrl} ${message}`, ...args)

  const { timeout, signal, probePath, isExpectedResponse } = options

  // A secure page can't open an insecure connection; detected before any request.
  if (window.location.protocol === 'https:' && apiUrl.startsWith('http://')) {
    debug('mixed content')

    return {
      kind: 'mixed-content'
    }
  }

  const timeoutSignal = timeout !== undefined ? AbortSignal.timeout(timeout) : undefined

  const combinedSignal = abortSignalAny([timeoutSignal, signal].filter(Boolean))

  const baseUrl = apiUrl.endsWith('/') ? apiUrl.slice(0, -1) : apiUrl
  const path = probePath.startsWith('/') ? probePath : `/${probePath}`
  const probeUrl = `${baseUrl}${path}?t=${Date.now()}`

  const abortedResult = (): HttpDiagnosticResult => {
    const kind = timeoutSignal?.aborted ? 'unreachable' : 'cancelled'

    debug(kind)

    return {
      kind
    }
  }

  const init: RequestInit = { signal: combinedSignal, cache: 'no-cache', redirect: 'manual' }

  try {
    const response = await fetch(probeUrl, { ...init, credentials: 'include' }).catch(
      (error: unknown) => {
        if (combinedSignal.aborted) throw error

        // Credentialed CORS may not be allowed
        return fetch(probeUrl, init)
      }
    )

    if (response.status === 403 && (await isMoonrakerErrorResponse(response))) {
      debug('host not allowed')

      return {
        kind: 'host-not-allowed'
      }
    }

    if (response.type === 'opaqueredirect' || response.status === 401 || response.status === 403) {
      debug('auth proxy', response.status)

      return {
        kind: 'auth-proxy'
      }
    }

    if (isExpectedResponse && !(await isExpectedResponse(response).catch(() => false))) {
      if (combinedSignal.aborted) return abortedResult()

      debug('unexpected response', response.status)

      return {
        kind: 'unexpected-response',
        status: response.status
      }
    }

    // Any other response means the server is reachable with CORS headers, so the
    // WebSocket failure is likely a reverse-proxy/path issue.
    debug('reachable', response.status)

    return {
      kind: 'reachable',
      status: response.status
    }
  } catch (error) {
    if (combinedSignal.aborted) return abortedResult()

    debug('cors fetch failed', error)

    // If a no-cors re-probe succeeds, the host is reachable and the earlier
    // failure was the CORS policy rather than an unreachable host.
    try {
      await fetch(probeUrl, {
        signal: combinedSignal,
        mode: 'no-cors',
        cache: 'no-cache'
      })

      debug('cors')

      return {
        kind: 'cors'
      }
    } catch (noCorsError) {
      if (combinedSignal.aborted) return abortedResult()

      debug('unreachable', noCorsError)

      return {
        kind: 'unreachable'
      }
    }
  }
}

export default diagnoseHttpEndpoint
