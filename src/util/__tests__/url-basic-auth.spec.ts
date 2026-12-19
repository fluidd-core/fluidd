import getUrlBasicAuthorization from '../url-basic-auth'

const basic = (credentials: string) =>
  `Basic ${Buffer.from(credentials, 'utf8').toString('base64')}`

describe('getUrlBasicAuthorization', () => {
  it.each([['http://host/cam/'], ['http://@host/cam/'], ['http://host/cam/?jwt=token']])(
    'returns undefined without credentials in "%s"',
    url => {
      expect(getUrlBasicAuthorization(new URL(url))).toBeUndefined()
    }
  )

  it.each([
    ['http://user:pass@host/cam/', 'user:pass'],
    ['http://user@host/cam/', 'user:'],
    ['http://:pass@host/cam/', ':pass'],
    ['http://user:p%40ss@host/cam/', 'user:p@ss'],
    ['http://user:p%3Ass@host/cam/', 'user:p:ss'],
    ['http://user:%25@host/cam/', 'user:%'],
    ['http://user:100%pass@host/cam/', 'user:100%pass'],
    ['http://user:é@host/cam/', 'user:é'],
    ['http://user:é%@host/cam/', 'user:é%'],
    ['http://usér:p%E9ss@host/cam/', 'usér:p%E9ss']
  ])('encodes the credentials in "%s" as "%s"', (url, credentials) => {
    expect(getUrlBasicAuthorization(new URL(url))).toBe(basic(credentials))
  })

  it('does not change the url', () => {
    const url = new URL('http://user:pass@host/cam/')

    getUrlBasicAuthorization(url)

    expect(url.href).toBe('http://user:pass@host/cam/')
  })
})
