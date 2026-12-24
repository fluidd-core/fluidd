import {
  isMoonrakerError,
  isMoonrakerClientError,
  isMoonrakerNotFoundError,
  isMoonrakerUnauthorizedError
} from '../is-moonraker-error'

const error = (code: number) => ({ code, message: 'error' })

describe('isMoonrakerError', () => {
  it('Expects a code and message object to be a Moonraker error', () => {
    expect(isMoonrakerError(error(400))).toBe(true)
  })

  it.each([
    null,
    undefined,
    'error',
    new Error('error'),
    { code: '401', message: 'error' },
    { code: 401 }
  ])('Expects %o not to be a Moonraker error', value => {
    expect(isMoonrakerError(value)).toBe(false)
  })
})

describe('isMoonrakerUnauthorizedError', () => {
  it.each([
    [-32602, true],
    [401, false],
    [404, false],
    [-32601, false],
    [500, false]
  ])('Expects code %i to be %s', (code, expected) => {
    expect(isMoonrakerUnauthorizedError(error(code))).toBe(expected)
  })
})

describe('isMoonrakerNotFoundError', () => {
  it.each([
    [-32601, true],
    [404, false],
    [401, false],
    [-32602, false],
    [503, false]
  ])('Expects code %i to be %s', (code, expected) => {
    expect(isMoonrakerNotFoundError(error(code))).toBe(expected)
  })
})

describe('isMoonrakerClientError', () => {
  it.each([
    [400, true],
    [404, true],
    [499, true],
    [-32601, true],
    [-32602, true],
    [399, false],
    [500, false],
    [503, false],
    [-32600, false],
    [-32700, false],
    [-32603, false]
  ])('Expects code %i to be %s', (code, expected) => {
    expect(isMoonrakerClientError(error(code))).toBe(expected)
  })
})
