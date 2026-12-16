<template>
  <video
    ref="streamingElement"
    autoplay
    disablePictureInPicture
    playsinline
    muted
    :style="cameraStyle"
    :crossorigin="crossorigin"
    @play="updateStatus('connected')"
    @error="updateStatus('error')"
  />
</template>

<script lang="ts">
import { consola } from 'consola'
import { markRaw } from 'vue'
import { Component, Ref, Mixins } from 'vue-property-decorator'
import CameraMixin from '@/mixins/camera'
import type { RTCConfigurationWithSdpSemantics } from '@/types'
import abortSignalAny from '@/util/abort-signal-any'

type RTCIceServerWithCredentialType = RTCIceServer & {
  credentialType?: 'password'
}

type MediamtxOffer = {
  iceUfrag: string
  icePwd: string
  medias: string[]
}

@Component({})
export default class WebrtcMediamtxCamera extends Mixins(CameraMixin) {
  @Ref('streamingElement')
  readonly cameraVideo!: HTMLVideoElement

  // webrtc player methods
  // adapted from https://github.com/bluenviron/mediamtx/blob/main/internal/servers/webrtc/reader.js

  whepUrl: string = ''
  whepSearch: string = ''
  authHeaders: Record<string, string> = {}
  sessionUrl: string = ''
  pc: RTCPeerConnection | null = null
  playbackAbortController: AbortController | null = null
  attemptAbortController: AbortController | null = null
  offerData: MediamtxOffer | null = null
  queuedCandidates: RTCIceCandidate[] = []

  unquoteCredential(v: string): string {
    return JSON.parse(`"${v}"`) as string
  }

  linkToIceServers(links: string | null): RTCIceServerWithCredentialType[] {
    return links !== null
      ? links.split(', ').map(link => {
          const m = link.match(
            /^<(.+?)>; rel="ice-server"(; username="(.*?)"; credential="(.*?)"; credential-type="password")?/i
          )
          const ret: RTCIceServerWithCredentialType = {
            urls: [m![1]]
          }

          if (m![3] !== undefined) {
            ret.username = this.unquoteCredential(m![3])
            ret.credential = this.unquoteCredential(m![4])
            ret.credentialType = 'password'
          }

          return ret
        })
      : []
  }

  parseOffer(offer: string): MediamtxOffer {
    const ret: MediamtxOffer = {
      iceUfrag: '',
      icePwd: '',
      medias: []
    }

    for (const line of offer.split('\r\n')) {
      if (line.startsWith('m=')) {
        ret.medias.push(line.slice('m='.length))
      } else if (ret.iceUfrag === '' && line.startsWith('a=ice-ufrag:')) {
        ret.iceUfrag = line.slice('a=ice-ufrag:'.length)
      } else if (ret.icePwd === '' && line.startsWith('a=ice-pwd:')) {
        ret.icePwd = line.slice('a=ice-pwd:'.length)
      }
    }

    return ret
  }

  generateSdpFragment(od: MediamtxOffer, candidates: RTCIceCandidate[]) {
    const candidatesByMedia: Record<number, RTCIceCandidate[]> = {}

    for (const candidate of candidates) {
      const mid = candidate.sdpMLineIndex!
      if (candidatesByMedia[mid] === undefined) {
        candidatesByMedia[mid] = []
      }
      candidatesByMedia[mid].push(candidate)
    }

    let frag = `a=ice-ufrag:${od.iceUfrag}\r\na=ice-pwd:${od.icePwd}\r\n`

    let mid = 0

    for (const media of od.medias) {
      if (candidatesByMedia[mid] !== undefined) {
        frag += `m=${media}\r\na=mid:${mid}\r\n`

        for (const candidate of candidatesByMedia[mid]) {
          frag += 'a=' + candidate.candidate + '\r\n'
        }
      }
      mid++
    }

    return frag
  }

  get whepRequestUrl() {
    return `${this.whepUrl}${this.whepSearch}`
  }

  async loadStream() {
    const playbackSignal = this.playbackAbortController?.signal

    if (!playbackSignal || playbackSignal.aborted) {
      return
    }

    // aborted by `closeStream`, so work from a failed attempt can't touch the retry replacing it
    const attemptAbortController = (this.attemptAbortController = new AbortController())
    const signal = abortSignalAny([playbackSignal, attemptAbortController.signal])

    try {
      this.updateStatus('connecting')

      const res = await fetch(this.whepRequestUrl, {
        method: 'OPTIONS',
        headers: this.authHeaders,
        signal
      })

      if (signal.aborted) {
        return
      }

      const config: RTCConfigurationWithSdpSemantics = {
        iceServers: this.linkToIceServers(res.headers.get('Link')),
        // https://webrtc.org/getting-started/unified-plan-transition-guide
        sdpSemantics: 'unified-plan'
      }

      const pc = (this.pc = markRaw(new RTCPeerConnection(config)))

      pc.addTransceiver('video', { direction: 'recvonly' })

      pc.onicecandidate = evt => {
        if (signal.aborted || evt.candidate === null) {
          return
        }

        if (this.sessionUrl === '') {
          this.queuedCandidates.push(evt.candidate)
        } else {
          this.sendLocalCandidates([evt.candidate], signal)
        }
      }

      // `disconnected` is transient and can recover on its own; `closed` arrives without our
      // `close()` when the server ends the session (e.g. a DTLS CloseNotify)
      pc.onconnectionstatechange = () => {
        if (signal.aborted) {
          return
        }

        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          consola.warn(`[WebrtcMediamtxCamera] peer connection ${pc.connectionState}`)

          this.onError()
        }
      }

      pc.ontrack = evt => {
        if (signal.aborted) {
          return
        }

        this.cameraVideo.srcObject = evt.streams[0] ?? new MediaStream([evt.track])
      }

      const offer = await pc.createOffer()

      if (signal.aborted) {
        return
      }

      this.offerData = this.parseOffer(offer.sdp ?? '')

      await pc.setLocalDescription(offer)

      if (signal.aborted) {
        return
      }

      const { sessionUrl, sdp } = await this.sendOffer(offer.sdp, signal)

      if (signal.aborted) {
        return
      }

      this.sessionUrl = sessionUrl

      await pc.setRemoteDescription({ type: 'answer', sdp })

      if (signal.aborted) {
        return
      }

      // candidates gathered before the answer arrived
      if (this.queuedCandidates.length !== 0) {
        this.sendLocalCandidates(this.queuedCandidates, signal)
        this.queuedCandidates = []
      }
    } catch (err: unknown) {
      // stopped, or a retry already started: the abort (or the closed `pc`) rejected a pending call
      if (signal.aborted) {
        return
      }

      consola.error(`[WebrtcMediamtxCamera] error on loadStream "${this.camera.name}"`, err)

      this.onError()
    }
  }

  // callers check their attempt's signal first: `closeStream` aborts it, so one failure
  // schedules a single retry
  onError() {
    this.updateStatus('error')

    const { sessionUrl } = this

    this.closeStream()

    // as upstream does: closing the connection ends a healthy session on the server, but one
    // that failed (e.g. on a rejected PATCH) may still be there
    if (sessionUrl) {
      fetch(sessionUrl, {
        method: 'DELETE',
        headers: this.authHeaders
      }).catch(() => {})
    }

    this.scheduleReconnect(this.loadStream, this.playbackAbortController?.signal)
  }

  // closing the connection is enough to end the session on the server
  closeStream() {
    this.attemptAbortController?.abort()
    this.attemptAbortController = null
    this.pc?.close()
    this.pc = null
    this.sessionUrl = ''
    this.queuedCandidates = []
  }

  async ensureStatus(res: Response, expectedStatus: number) {
    if (res.status === expectedStatus) {
      return
    }

    if (res.status === 404) {
      throw new Error('stream not found')
    }

    // MediaMTX explains a rejected request in a JSON body
    if (res.status === 400) {
      const body: unknown = await res.json().catch(() => undefined)

      if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string') {
        throw new Error(body.error)
      }
    }

    throw new Error(`bad status code ${res.status}`)
  }

  async sendLocalCandidates(candidates: RTCIceCandidate[], signal: AbortSignal) {
    try {
      const res = await fetch(this.sessionUrl, {
        signal,
        method: 'PATCH',
        headers: {
          ...this.authHeaders,
          'Content-Type': 'application/trickle-ice-sdpfrag',
          'If-Match': '*'
        },
        body: this.generateSdpFragment(this.offerData!, candidates)
      })

      await this.ensureStatus(res, 204)
    } catch (err: unknown) {
      if (signal.aborted) {
        return
      }

      consola.error('[WebrtcMediamtxCamera] error on sendLocalCandidates', err)

      this.onError()
    }
  }

  async sendOffer(offerSdp: string | undefined, signal: AbortSignal) {
    const res = await fetch(this.whepRequestUrl, {
      signal,
      method: 'POST',
      headers: {
        ...this.authHeaders,
        'Content-Type': 'application/sdp'
      },
      body: offerSdp
    })

    await this.ensureStatus(res, 201)

    // Servers behind a reverse proxy (e.g. spyglass under /webcam/webrtc/) return a
    // root-absolute Location that omits the proxy prefix, so only take the session id
    // from it and append that to the WHEP url. Newer servers add the request query to it,
    // which `whepSearch` already carries
    const location = res.headers.get('location')
    const sessionId = location ? new URL(location, this.whepUrl).pathname.split('/').pop() : ''

    if (!sessionId) {
      throw new Error('missing session location')
    }

    return {
      sessionUrl: `${this.whepUrl}/${sessionId}${this.whepSearch}`,
      sdp: await res.text()
    }
  }

  // `URL` keeps a literal `%` in credentials (e.g. `100%pass`), which `decodeURIComponent`
  // rejects: use those as typed
  decodeCredential(value: string) {
    try {
      return decodeURIComponent(value)
    } catch {
      return value
    }
  }

  // UTF-8 safe, unlike a bare `btoa`, which throws on characters outside Latin-1
  encodeBasicCredentials(username: string, password: string) {
    const bytes = new TextEncoder().encode(`${username}:${password}`)

    return btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''))
  }

  startPlayback() {
    const url = this.buildAbsoluteUrl(this.camera.stream_url || '')

    if (!url.pathname.endsWith('/')) {
      url.pathname += '/'
    }

    // `fetch` refuses URLs with credentials: send them as a header instead
    const { username, password } = url

    this.authHeaders =
      username || password
        ? {
            Authorization: `Basic ${this.encodeBasicCredentials(
              this.decodeCredential(username),
              this.decodeCredential(password)
            )}`
          }
        : {}

    // MediaMTX reads auth (e.g. `?jwt=`) from the query, so it goes on every WHEP request
    this.whepSearch = url.search

    // resolving `whep` against it drops the query and hash, but not the credentials
    url.username = ''
    url.password = ''

    this.whepUrl = new URL('whep', url).toString()

    this.playbackAbortController = new AbortController()

    this.loadStream()
  }

  stopPlayback() {
    this.playbackAbortController?.abort()
    this.playbackAbortController = null
    this.updateStatus('disconnected')
    this.closeStream()
    this.cameraVideo.srcObject = null
  }
}
</script>
