import consola from 'consola'
import abortSignalAny from './abort-signal-any'

export type HttpDiagnosticResult =
  | { kind: 'mixed-content' }
  | { kind: 'cors' }
  | { kind: 'reachable'; status: number }
  | { kind: 'auth-proxy' }
  | { kind: 'unexpected-response'; status: number }
  | { kind: 'unreachable' }
  | { kind: 'cancelled' }

export interface DiagnoseOptions {
  timeout?: number
  signal?: AbortSignal
  // A path the service never protects, so a redirect, 401 or 403 there comes from a proxy
  probePath: string
  // Retried without when the service doesn't allow credentialed CORS
  credentials?: RequestCredentials
  isExpectedResponse?: (response: Response) => Promise<boolean>
}

const diagnoseHttpEndpoint = async (
  apiUrl: string,
  options: DiagnoseOptions
): Promise<HttpDiagnosticResult> => {
  const debug = (message: string, ...args: unknown[]) =>
    consola.debug(`[diagnoseHttpEndpoint] ${apiUrl} ${message}`, ...args)

  const { timeout, signal, probePath, credentials, isExpectedResponse } = options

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

  const corsProbe = (credentials?: RequestCredentials) =>
    fetch(probeUrl, {
      signal: combinedSignal,
      cache: 'no-cache',
      redirect: 'manual',
      credentials
    })

  try {
    const response = await corsProbe(credentials).catch((error: unknown) => {
      if (credentials !== 'include' || combinedSignal.aborted) throw error

      return corsProbe()
    })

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
