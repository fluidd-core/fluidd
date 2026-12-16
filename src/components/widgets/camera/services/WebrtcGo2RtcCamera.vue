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

type Go2RtcMessage = {
  type: 'webrtc/candidate' | 'webrtc/offer' | 'webrtc/answer' | 'error'
  value?: string
}

@Component({})
export default class WebrtcGo2RtcCamera extends Mixins(CameraMixin) {
  @Ref('streamingElement')
  readonly cameraVideo!: HTMLVideoElement

  get isPlaybackSupported() {
    return typeof RTCPeerConnection !== 'undefined'
  }

  pc: RTCPeerConnection | null = null
  ws: WebSocket | null = null
  playbackAbortController: AbortController | null = null

  // adapted from https://github.com/AlexxIT/go2rtc/blob/a0a2f820c30aae04e434d82e0c2ce50b43d61498/www/video-rtc.js

  loadStream() {
    try {
      this.closeStream()

      const abortControllerSignal = this.playbackAbortController?.signal

      if (!abortControllerSignal || abortControllerSignal.aborted) {
        return
      }

      this.updateStatus('connecting')

      const url = this.buildAbsoluteUrl(this.camera.stream_url || '')

      const socketUrl = new URL('api/ws' + url.search, url)

      socketUrl.protocol = socketUrl.protocol === 'https:' ? 'wss:' : 'ws:'

      this.ws = markRaw(new WebSocket(socketUrl))
      this.ws.onopen = this.onWebSocketOpen
      this.ws.onmessage = this.onWebSocketMessage
      this.ws.onclose = this.onWebSocketClose

      this.updateRawCameraUrl(url.toString())
    } catch (e) {
      consola.error(`[WebrtcGo2RtcCamera] failed to start playback "${this.camera.name}"`, e)
    }
  }

  async onWebSocketOpen() {
    consola.debug('[WebrtcGo2RtcCamera] socket opened')

    const config: RTCConfigurationWithSdpSemantics = {
      bundlePolicy: 'max-bundle',
      iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }],
      sdpSemantics: 'unified-plan'
    }

    const pc = (this.pc = markRaw(new RTCPeerConnection(config)))

    pc.onicecandidate = ev => {
      if (this.pc !== pc) return

      // an empty candidate signals the end of candidates
      this.send({ type: 'webrtc/candidate', value: ev.candidate?.candidate ?? '' })
    }

    pc.onconnectionstatechange = () => {
      if (this.pc !== pc) return

      switch (pc.connectionState) {
        case 'connected': {
          const tracks = pc
            .getTransceivers()
            .filter(tr => tr.currentDirection === 'recvonly')
            .map(tr => tr.receiver.track)

          this.cameraVideo.srcObject = new MediaStream(tracks)

          // signaling is done; go2rtc keeps the WebRTC session without the socket
          this.closeSocket()

          break
        }
        case 'failed':
        case 'disconnected':
          consola.warn(`[WebrtcGo2RtcCamera] peer connection ${pc.connectionState}`)

          this.onError()
      }
    }

    pc.addTransceiver('video', { direction: 'recvonly' })

    try {
      const offer = await pc.createOffer()

      await pc.setLocalDescription(offer)

      // stopped or restarted while negotiating
      if (this.pc !== pc) {
        return
      }

      this.send({ type: 'webrtc/offer', value: offer.sdp })
    } catch (e) {
      // a stop or restart closes `pc`, which rejects any pending call on it
      if (this.pc === pc) {
        consola.error('[WebrtcGo2RtcCamera] failed to create offer', e)

        this.onError()
      }
    }
  }

  async onWebSocketMessage(ev: MessageEvent) {
    const msg = JSON.parse(ev.data) as Go2RtcMessage
    const pc = this.pc

    switch (msg.type) {
      case 'webrtc/candidate':
        try {
          await pc?.addIceCandidate({ candidate: msg.value, sdpMid: '0' })
        } catch (error) {
          if (this.pc === pc) {
            consola.warn('[WebrtcGo2RtcCamera] RTCPeerConnection.addIceCandidate() error', error)
          }
        }
        break

      case 'webrtc/answer':
        try {
          await pc?.setRemoteDescription({ type: 'answer', sdp: msg.value })
        } catch (error) {
          if (this.pc === pc) {
            consola.error('[WebrtcGo2RtcCamera] failed to set remote description', error)

            this.onError()
          }
        }
        break

      case 'error':
        consola.error(`[WebrtcGo2RtcCamera] ${msg.value}`)

        this.onError()
    }
  }

  // our own closes detach this handler first, so this close came from the server or network
  onWebSocketClose(ev: CloseEvent) {
    consola.error('[WebrtcGo2RtcCamera] socket closed', ev)

    this.onError()
  }

  send(msg: Go2RtcMessage) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg))
    }
  }

  onError() {
    this.updateStatus('error')

    this.closeStream()

    this.scheduleReconnect(this.loadStream, this.playbackAbortController?.signal)
  }

  closeStream() {
    this.pc?.close()
    this.pc = null
    this.closeSocket()
  }

  // detach the handlers first, so the old socket's late `close` event can't
  // report an error or schedule a reconnect for the playback replacing it
  closeSocket() {
    if (this.ws) {
      this.ws.onopen = null
      this.ws.onmessage = null
      this.ws.onclose = null
      this.ws.close()
      this.ws = null
    }
  }

  startPlayback() {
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
