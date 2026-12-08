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

type RTCConfigurationWithSdpSemantics = RTCConfiguration & {
  sdpSemantics: 'unified-plan'
}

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
  // adapted from https://github.com/bluenviron/mediamtx/blob/main/internal/servers/webrtc/read_index.html

  whepUrl: string = ''
  sessionUrl: string = ''
  pc: RTCPeerConnection | null = null
  playbackAbortController: AbortController | null = null
  restartTimeout: ReturnType<typeof setTimeout> | null = null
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

  async loadStream() {
    const abortControllerSignal = this.playbackAbortController?.signal

    if (!abortControllerSignal || abortControllerSignal.aborted) {
      return
    }

    try {
      this.updateStatus('connecting')

      const res = await fetch(this.whepUrl, {
        method: 'OPTIONS',
        signal: abortControllerSignal
      })

      const config: RTCConfigurationWithSdpSemantics = {
        iceServers: this.linkToIceServers(res.headers.get('Link')),
        // https://webrtc.org/getting-started/unified-plan-transition-guide
        sdpSemantics: 'unified-plan'
      }

      const pc = (this.pc = markRaw(new RTCPeerConnection(config)))

      pc.addTransceiver('video', { direction: 'recvonly' })

      pc.onicecandidate = evt => {
        if (this.pc !== pc || this.restartTimeout !== null) {
          return
        }

        if (evt.candidate !== null) {
          if (this.sessionUrl === '') {
            this.queuedCandidates.push(evt.candidate)
          } else {
            this.sendLocalCandidates([evt.candidate], abortControllerSignal)
          }
        }
      }

      pc.oniceconnectionstatechange = () => {
        if (this.pc !== pc || this.restartTimeout !== null) {
          return
        }

        if (pc.iceConnectionState === 'disconnected') {
          consola.warn('[WebrtcMediamtxCamera] peer connection disconnected')

          this.onError()
        }
      }

      pc.ontrack = evt => {
        if (this.pc !== pc) {
          return
        }

        this.cameraVideo.srcObject = evt.streams[0]
      }

      const offer = await pc.createOffer()

      // stopped or restarted while negotiating
      if (abortControllerSignal.aborted || this.pc !== pc) {
        return
      }

      this.offerData = this.parseOffer(offer.sdp ?? '')

      await pc.setLocalDescription(offer)

      if (abortControllerSignal.aborted || this.pc !== pc) {
        return
      }

      this.sendOffer(pc, offer, abortControllerSignal)
    } catch (err: unknown) {
      // stopped or restarted: the abort (or the closed `pc`) rejected a pending call
      if (abortControllerSignal.aborted) {
        return
      }

      consola.error(`[WebrtcMediamtxCamera] error on loadStream "${this.camera.name}"`, err)

      this.onError()
    }
  }

  onError() {
    this.updateStatus('error')

    if (this.restartTimeout !== null) {
      return
    }

    if (this.pc !== null) {
      this.pc.close()
      this.pc = null
    }

    this.restartTimeout = setTimeout(() => {
      this.restartTimeout = null
      this.loadStream()
    }, 2000)

    if (this.sessionUrl) {
      fetch(this.sessionUrl, {
        method: 'DELETE'
      })

      this.sessionUrl = ''
    }

    this.queuedCandidates = []
  }

  async sendLocalCandidates(candidates: RTCIceCandidate[], abortControllerSignal: AbortSignal) {
    try {
      const res = await fetch(this.sessionUrl, {
        signal: abortControllerSignal,
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/trickle-ice-sdpfrag',
          'If-Match': '*'
        },
        body: this.generateSdpFragment(this.offerData!, candidates)
      })

      switch (res.status) {
        case 204:
          break

        case 404:
          throw new Error('stream not found')

        default:
          throw new Error(`bad status code ${res.status}`)
      }
    } catch (err: unknown) {
      if (abortControllerSignal.aborted) {
        return
      }

      consola.error('[WebrtcMediamtxCamera] error on sendLocalCandidates', err)

      this.onError()
    }
  }

  onRemoteAnswer(pc: RTCPeerConnection, sdp: string, abortControllerSignal: AbortSignal) {
    // a retry or restart replaced `pc` while its offer was in flight
    if (this.pc !== pc || this.restartTimeout !== null) {
      return
    }

    pc.setRemoteDescription(
      new RTCSessionDescription({
        type: 'answer',
        sdp
      })
    )

    if (this.queuedCandidates.length !== 0) {
      this.sendLocalCandidates(this.queuedCandidates, abortControllerSignal)
      this.queuedCandidates = []
    }
  }

  async sendOffer(
    pc: RTCPeerConnection,
    offer: RTCSessionDescriptionInit,
    abortControllerSignal: AbortSignal
  ) {
    try {
      const res = await fetch(this.whepUrl, {
        signal: abortControllerSignal,
        method: 'POST',
        headers: {
          'Content-Type': 'application/sdp'
        },
        body: offer.sdp
      })

      // `onError` retries without aborting: a slow answer can arrive after the retry started
      if (this.pc !== pc) {
        return
      }

      switch (res.status) {
        case 201:
          break

        case 404:
          throw new Error('stream not found')

        default:
          throw new Error(`bad status code ${res.status}`)
      }

      // Servers behind a reverse proxy (e.g. spyglass under /webcam/webrtc/) return a
      // root-absolute Location that omits the proxy prefix, so only take the session id
      // from it and append that to the WHEP url
      const location = res.headers.get('location') ?? ''
      const sessionId = location.slice(location.lastIndexOf('/') + 1)

      if (sessionId === '') {
        throw new Error('missing session location')
      }

      this.sessionUrl = `${this.whepUrl}/${sessionId}`

      const sdp = await res.text()

      this.onRemoteAnswer(pc, sdp, abortControllerSignal)
    } catch (err: unknown) {
      if (abortControllerSignal.aborted) {
        return
      }

      consola.error('[WebrtcMediamtxCamera] error on sendOffer', err)

      this.onError()
    }
  }

  get baseUrl() {
    const baseUrl = this.buildAbsoluteUrl(this.camera.stream_url || '')

    if (!baseUrl.pathname.endsWith('/')) {
      baseUrl.pathname += '/'
    }

    return baseUrl
  }

  startPlayback() {
    this.playbackAbortController = new AbortController()
    this.whepUrl = new URL('whep', this.baseUrl).toString()

    this.loadStream()
  }

  stopPlayback() {
    this.playbackAbortController?.abort()
    this.playbackAbortController = null
    this.updateStatus('disconnected')
    this.sessionUrl = ''
    this.queuedCandidates = []

    if (this.restartTimeout) {
      clearTimeout(this.restartTimeout)
      this.restartTimeout = null
    }
    if (this.pc) {
      this.pc.close()
      this.pc = null
    }
    this.cameraVideo.src = ''
    this.cameraVideo.srcObject = null
  }
}
</script>
