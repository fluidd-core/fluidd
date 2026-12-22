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
    @error="handleVideoError"
  />
</template>

<script lang="ts">
import { consola } from 'consola'
import JMuxer from 'jmuxer'
import { markRaw } from 'vue'
import { Component, Ref, Mixins } from 'vue-property-decorator'
import CameraMixin from '@/mixins/camera'

@Component({})
export default class JmuxerStreamCamera extends Mixins(CameraMixin) {
  @Ref('streamingElement')
  readonly cameraVideo!: HTMLVideoElement

  get isPlaybackSupported() {
    return (
      'MediaSource' in window || 'ManagedMediaSource' in window || 'WebKitMediaSource' in window
    )
  }

  jmuxer: JMuxer | null = null
  ws: WebSocket | null = null

  // raw H.264 (Annex B) frames over a WebSocket, remuxed to MSE by jMuxer
  loadStream() {
    this.closeStream()

    try {
      this.updateStatus('connecting')

      const url = this.buildAbsoluteUrl(this.camera.stream_url || '')

      url.protocol = url.protocol.replace('http', 'ws')

      this.jmuxer = markRaw(
        new JMuxer({
          node: this.cameraVideo,
          mode: 'video',
          fps: this.camera.target_fps || 25,
          readFpsFromTrack: true,
          onError: (data: unknown) => {
            consola.error(`[JmuxerStreamCamera] jMuxer error "${this.camera.name}"`, data)
          }
        })
      )

      const ws = (this.ws = markRaw(new WebSocket(url)))

      ws.binaryType = 'arraybuffer'
      ws.onmessage = (ev: MessageEvent) => {
        if (ev.data instanceof ArrayBuffer) {
          this.jmuxer?.feed({
            video: new Uint8Array(ev.data)
          })
        }
      }

      ws.onclose = (ev: CloseEvent) => {
        consola.error('[JmuxerStreamCamera] socket closed', ev)

        this.onError()
      }
    } catch (e) {
      consola.error(`[JmuxerStreamCamera] failed to start playback "${this.camera.name}"`, e)

      this.onError()
    }
  }

  handleVideoError() {
    // on iPhones jMuxer removes `src` and plays from a `<source>`
    if (this.cameraVideo.getAttribute('src') === '') {
      return
    }

    this.updateStatus('error')
  }

  closeStream() {
    if (this.ws) {
      this.ws.onmessage = null
      this.ws.onclose = null
      this.ws.close()
      this.ws = null
    }

    this.jmuxer?.destroy()
    this.jmuxer = null
  }

  clearStreamingElement() {
    this.cameraVideo.src = ''
  }
}
</script>
