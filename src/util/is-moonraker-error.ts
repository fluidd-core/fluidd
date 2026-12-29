export interface MoonrakerError {
  code: number
  message: string
}

export const JsonRpcErrorCode = {
  ParseError: -32700,
  InvalidRequest: -32600,
  MethodNotFound: -32601,
  InvalidParams: -32602,
  InternalError: -32603
} as const

export const isMoonrakerError = (value: unknown): value is MoonrakerError =>
  value != null &&
  typeof value === 'object' &&
  'code' in value &&
  typeof value.code === 'number' &&
  'message' in value &&
  typeof value.message === 'string'

// Moonraker's JSON-RPC layer maps a 404 to MethodNotFound and a 401 to InvalidParams
export const isMoonrakerUnauthorizedError = (error: MoonrakerError): boolean =>
  error.code === JsonRpcErrorCode.InvalidParams

// Also matches a method missing on an old Moonraker
export const isMoonrakerNotFoundError = (error: MoonrakerError): boolean =>
  error.code === JsonRpcErrorCode.MethodNotFound

// 4xx, plus Moonraker's JSON-RPC remaps of 404 and 401
export const isMoonrakerClientError = (error: MoonrakerError): boolean =>
  (error.code >= 400 && error.code < 500) ||
  isMoonrakerNotFoundError(error) ||
  isMoonrakerUnauthorizedError(error)

// The traceback tells Moonraker apart from proxies using the same error shape
export const isMoonrakerErrorResponse = async (response: Response): Promise<boolean> => {
  try {
    const body: unknown = await response.json()

    return (
      body != null &&
      typeof body === 'object' &&
      'error' in body &&
      isMoonrakerError(body.error) &&
      body.error.code === response.status &&
      'traceback' in body.error &&
      typeof body.error.traceback === 'string'
    )
  } catch {
    return false
  }
}
