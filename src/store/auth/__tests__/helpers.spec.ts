import { consola } from 'consola'
import { JsonRpcErrorCode } from '@/util/is-moonraker-error'

const { accessRefreshJwt } = vi.hoisted(() => ({
  accessRefreshJwt: vi.fn<(refreshToken: string) => Promise<{ token?: string }>>()
}))

vi.mock('@/api/socketActions', () => ({ SocketActions: { accessRefreshJwt } }))

// A static import fails type-check, as it pulls in the whole store
const { getAccessToken } = await vi.importActual<{
  getAccessToken: (keys: { userToken: string; refreshToken: string }) => Promise<string | null>
}>('../helpers')

const keys = { userToken: 'user-token', refreshToken: 'refresh-token' }

const NOW = new Date('2026-01-01T00:00:00Z')

const createToken = (name: string, expiresIn: number) => {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')

  return `${encode({ alg: 'EdDSA' })}.${encode({ name, exp: NOW.getTime() / 1000 + expiresIn })}.`
}

const validToken = createToken('access', 3600)
const expiredToken = createToken('access', -1)
const validRefreshToken = createToken('refresh', 3600)
const expiredRefreshToken = createToken('refresh', -1)

describe('getAccessToken', () => {
  let storage: Map<string, string>

  const store = (userToken: string | null, refreshToken: string | null) => {
    if (userToken !== null) storage.set(keys.userToken, userToken)
    if (refreshToken !== null) storage.set(keys.refreshToken, refreshToken)
  }

  const stored = () => [storage.get(keys.userToken), storage.get(keys.refreshToken)]

  beforeEach(() => {
    storage = new Map()

    vi.useFakeTimers({ now: NOW })
    vi.spyOn(consola, 'error').mockImplementation(() => {})
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key)
    })
  })

  afterEach(() => {
    accessRefreshJwt.mockReset()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('returns a valid token without refreshing it', async () => {
    store(validToken, validRefreshToken)

    await expect(getAccessToken(keys)).resolves.toBe(validToken)
    expect(accessRefreshJwt).not.toHaveBeenCalled()
    expect(stored()).toEqual([validToken, validRefreshToken])
  })

  it.each([
    ['expired', expiredToken],
    ['corrupt', 'corrupt'],
    ['missing', null]
  ])('refreshes and saves the token when it is %s', async (_, token) => {
    const newToken = createToken('new', 3600)

    store(token, validRefreshToken)
    accessRefreshJwt.mockResolvedValue({ token: newToken })

    await expect(getAccessToken(keys)).resolves.toBe(newToken)
    expect(accessRefreshJwt).toHaveBeenCalledExactlyOnceWith(validRefreshToken)
    expect(stored()).toEqual([newToken, validRefreshToken])
  })

  it('clears both tokens when the refresh is rejected as unauthorized', async () => {
    store(expiredToken, validRefreshToken)
    accessRefreshJwt.mockRejectedValue({
      code: JsonRpcErrorCode.InvalidParams,
      message: 'Unauthorized'
    })

    await expect(getAccessToken(keys)).resolves.toBeNull()
    expect(stored()).toEqual([undefined, undefined])
  })

  it.each([
    ['a dropped socket', new Error('Socket disconnected')],
    ['another Moonraker error', { code: 503, message: 'Unavailable' }]
  ])('keeps both tokens when the refresh fails with %s', async (_, error) => {
    store(expiredToken, validRefreshToken)
    accessRefreshJwt.mockRejectedValue(error)

    await expect(getAccessToken(keys)).resolves.toBeNull()
    expect(stored()).toEqual([expiredToken, validRefreshToken])
  })

  it.each([
    ['expired', expiredRefreshToken],
    ['corrupt', 'corrupt'],
    ['missing', null]
  ])('clears both tokens without a request when the refresh token is %s', async (_, token) => {
    store(expiredToken, token)

    await expect(getAccessToken(keys)).resolves.toBeNull()
    expect(accessRefreshJwt).not.toHaveBeenCalled()
    expect(stored()).toEqual([undefined, undefined])
  })
})
