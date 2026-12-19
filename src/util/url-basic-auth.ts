// decodes each run of escapes on its own: `URL` encodes non-ASCII but keeps a literal `%`
// (`é%` becomes `%C3%A9%`), which would make decoding the whole value throw
const decodeCredential = (value: string) =>
  value.replace(/(%[0-9a-f]{2})+/gi, escapes => {
    try {
      return decodeURIComponent(escapes)
    } catch {
      return escapes
    }
  })

// UTF-8 safe, unlike a bare `btoa`
const encodeBase64 = (value: string) => {
  const bytes = new TextEncoder().encode(value)

  return btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''))
}

// `Authorization` value for the url's `user:pass@` credentials, if any: `fetch` refuses urls
// with credentials, so callers send this header and clear them from the url
const getUrlBasicAuthorization = (url: URL): string | undefined => {
  const { username, password } = url

  if (!username && !password) {
    return undefined
  }

  return `Basic ${encodeBase64(`${decodeCredential(username)}:${decodeCredential(password)}`)}`
}

export default getUrlBasicAuthorization
