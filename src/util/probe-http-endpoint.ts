import { isMoonrakerErrorResponse } from './is-moonraker-error'

export interface HttpProbeResult {
  response: Response
  credentialed: boolean
  rejectedBy: 'moonraker' | 'proxy' | null
}

const getRejectedBy = async (response: Response): Promise<HttpProbeResult['rejectedBy']> => {
  if (response.type === 'opaqueredirect') return 'proxy'

  if (response.status !== 401 && response.status !== 403) return null

  return (await isMoonrakerErrorResponse(response)) ? 'moonraker' : 'proxy'
}

const probeHttpEndpoint = async (url: string, signal: AbortSignal): Promise<HttpProbeResult> => {
  const init: RequestInit = { signal, cache: 'no-store', redirect: 'manual' }
  let credentialed = true

  const response = await fetch(url, { ...init, credentials: 'include' }).catch((error: unknown) => {
    if (signal.aborted) throw error

    // Credentialed CORS may not be allowed
    credentialed = false

    return fetch(url, init)
  })

  const rejectedBy = await getRejectedBy(response)

  // An aborted body read looks like a proxy answer
  signal.throwIfAborted()

  return { response, credentialed, rejectedBy }
}

export default probeHttpEndpoint
