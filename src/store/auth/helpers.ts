import { consola } from 'consola'
import { jwtDecode } from 'jwt-decode'
import { SocketActions } from '@/api/socketActions'
import { isMoonrakerError, isMoonrakerUnauthorizedError } from '@/util/is-moonraker-error'
import type { TokenKeys } from '../config/types'

const isTokenExpired = (rawToken: string): boolean => {
  try {
    const { exp } = jwtDecode(rawToken)
    return exp !== undefined && exp * 1000 < Date.now()
  } catch {
    return true
  }
}

export const setTokens = (keys: TokenKeys, token: string, refreshToken: string) => {
  localStorage.setItem(keys.userToken, token)
  localStorage.setItem(keys.refreshToken, refreshToken)
}

export const clearTokens = (keys: TokenKeys) => {
  localStorage.removeItem(keys.userToken)
  localStorage.removeItem(keys.refreshToken)
}

export const getAccessToken = async (keys: TokenKeys): Promise<string | null> => {
  const token = localStorage.getItem(keys.userToken)

  if (token && !isTokenExpired(token)) {
    return token
  }

  const refreshToken = localStorage.getItem(keys.refreshToken)

  if (refreshToken && !isTokenExpired(refreshToken)) {
    try {
      const response = await SocketActions.accessRefreshJwt(refreshToken)

      if (response.token) {
        localStorage.setItem(keys.userToken, response.token)

        return response.token
      }
    } catch (e) {
      consola.error('Error during token refresh', e)

      // if it's NOT an unauthorized error (Moonraker's -32602), bail out without
      // touching tokens; otherwise fall through to the clear at the bottom.
      if (!isMoonrakerError(e) || !isMoonrakerUnauthorizedError(e)) {
        return null
      }
    }
  }

  clearTokens(keys)

  return null
}
