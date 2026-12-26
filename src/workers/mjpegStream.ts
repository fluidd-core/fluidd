import getUrlBasicAuthorization from '@/util/url-basic-auth'

const chunkSize = 8192 // 8KB chunks for good performance

const initialStorageSize = 65536 // 64KB

const headerEndPattern = new Uint8Array([13, 10, 13, 10]) // \r\n\r\n

const indexOfBytes = (buffer: Uint8Array, pattern: Uint8Array, startIndex?: number): number => {
  while (true) {
    const index = buffer.indexOf(pattern[0], startIndex)

    if (index === -1 || index + pattern.length > buffer.length) {
      return -1
    }

    if (pattern.every((byte, patternIndex) => buffer[index + patternIndex] === byte)) {
      return index
    }

    startIndex = index + 1
  }
}

const mjpegStream = async (url: string, sendFrame: (data: Uint8Array<ArrayBuffer>) => void) => {
  const requestUrl = new URL(url)
  const authorization = getUrlBasicAuthorization(requestUrl)

  requestUrl.username = ''
  requestUrl.password = ''

  const response = await fetch(requestUrl, {
    mode: 'cors',
    headers: authorization ? { Authorization: authorization } : undefined
  })

  if (!response.ok || !response.body) {
    throw new Error(`Failed to fetch MJPEG stream: ${response.status}`)
  }

  const contentType = response.headers.get('content-type') || ''

  if (!contentType.includes('multipart')) {
    throw new Error(`Invalid content-type "${contentType}"`)
  }

  const boundary = contentType.match(/boundary=([^;]+)/)?.[1]

  if (!boundary) {
    throw new Error(`Boundary not found in content-type "${contentType}"`)
  }

  const boundaryBytes = new TextEncoder().encode(`--${boundary}`)

  const reader = response.body.getReader({
    mode: 'byob'
  })

  let storage = new Uint8Array(initialStorageSize)
  let length = 0
  let partStart = -1 // right after the last boundary found
  let scanFrom = 0

  try {
    while (true) {
      const chunk = new Uint8Array(chunkSize)
      const { done, value } = await reader.read(chunk)

      if (done) {
        break
      }

      const newLength = length + value.length

      if (newLength > storage.length) {
        const newStorage = new Uint8Array(Math.max(storage.length * 2, newLength))
        newStorage.set(storage.subarray(0, length))
        storage = newStorage
      }

      storage.set(value, length)
      length = newLength

      const buffer = storage.subarray(0, length)
      let consumed = 0

      while (true) {
        const boundaryStart = indexOfBytes(buffer, boundaryBytes, scanFrom)

        if (boundaryStart === -1) {
          // a boundary may be split across reads
          scanFrom = Math.max(scanFrom, length - boundaryBytes.length + 1)

          break
        }

        if (partStart !== -1) {
          const headerEnd = indexOfBytes(buffer, headerEndPattern, partStart)

          if (headerEnd !== -1 && headerEnd < boundaryStart) {
            // must be a copy: `sendFrame` transfers it
            sendFrame(buffer.slice(headerEnd + headerEndPattern.length, boundaryStart))
          }
        }

        consumed = boundaryStart
        partStart = scanFrom = boundaryStart + boundaryBytes.length
      }

      if (consumed > 0) {
        storage.copyWithin(0, consumed, length)
        length -= consumed
        partStart -= consumed
        scanFrom -= consumed
      }
    }
  } finally {
    reader.releaseLock()
  }
}

export default mjpegStream
