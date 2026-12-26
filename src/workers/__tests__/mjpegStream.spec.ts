import mjpegStream from '../mjpegStream'

const encode = (text: string) => new TextEncoder().encode(text)

const createFrame = (size: number, seed: number) =>
  Uint8Array.from({ length: size }, (_, index) => (index * 31 + seed) % 256)

const createBody = (frames: Uint8Array[]) => {
  const parts = frames.flatMap(frame => [
    encode(`--frame\r\nContent-Type: image/jpeg\r\nContent-Length: ${frame.length}\r\n\r\n`),
    frame
  ])

  return Uint8Array.from([...parts, encode('--frame')].flatMap(part => [...part]))
}

const createStream = (body: Uint8Array, chunkSize: number) => {
  let offset = 0

  return new ReadableStream({
    type: 'bytes',
    pull(controller) {
      if (offset >= body.length) {
        controller.close()
        controller.byobRequest?.respond(0)

        return
      }

      controller.enqueue(body.slice(offset, offset + chunkSize))
      offset += chunkSize
    }
  })
}

const readFrames = async (body: Uint8Array, chunkSize: number, url = 'http://localhost/stream') => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(createStream(body, chunkSize), {
          headers: { 'content-type': 'multipart/x-mixed-replace;boundary=frame' }
        })
    )
  )

  const frames: Uint8Array[] = []

  await mjpegStream(url, data => frames.push(data))

  return frames
}

describe('mjpegStream', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it.each([1, 7, 1000, 8192, 100000])('extracts every frame from %i byte chunks', async size => {
    const frames = [createFrame(300, 1), createFrame(5000, 2), createFrame(20, 3)]

    expect(await readFrames(createBody(frames), size)).toEqual(frames)
  })

  it('extracts frames larger than the initial buffer', async () => {
    const frames = [createFrame(200000, 1), createFrame(10, 2), createFrame(150000, 3)]

    expect(await readFrames(createBody(frames), 8192)).toEqual(frames)
  })

  it('skips parts without a header end', async () => {
    const frame = createFrame(50, 1)
    const body = Uint8Array.from([...encode('--frame\r\nbroken'), ...createBody([frame])])

    expect(await readFrames(body, 16)).toEqual([frame])
  })

  it('sends url credentials as a header', async () => {
    await readFrames(createBody([]), 16, 'http://user:pass@localhost/stream?a=1')

    const [url, init] = vi.mocked(fetch).mock.calls[0]

    expect(String(url)).toBe('http://localhost/stream?a=1')
    expect(new Headers(init?.headers).get('Authorization')).toBe(`Basic ${btoa('user:pass')}`)
  })

  it('sends no authorization without url credentials', async () => {
    await readFrames(createBody([]), 16)

    const [, init] = vi.mocked(fetch).mock.calls[0]

    expect(new Headers(init?.headers).has('Authorization')).toBe(false)
  })

  it('ignores data before the first boundary', async () => {
    const frame = createFrame(50, 1)
    const body = Uint8Array.from([...encode('preamble\r\n\r\n'), ...createBody([frame])])

    expect(await readFrames(body, 16)).toEqual([frame])
  })
})
