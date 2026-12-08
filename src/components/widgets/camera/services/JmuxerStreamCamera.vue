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
import JMuxer from 'jmuxer'
import { markRaw } from 'vue'
import { Component, Ref, Mixins } from 'vue-property-decorator'
import CameraMixin from '@/mixins/camera'
import sleep from '@/util/sleep'

@Component({})
export default class JmuxerStreamCamera extends Mixins(CameraMixin) {
  @Ref('streamingElement')
  readonly cameraVideo!: HTMLVideoElement

  jmuxer: JMuxer | null = null
  ws: WebSocket | null = null
  playbackAbortController: AbortController | null = null
  sleepAbortController: AbortController | null = null

  // raw H.264 (Annex B) frames over a WebSocket, remuxed to MSE by jMuxer
  loadStream() {
    this.closeStream()

    const abortControllerSignal = this.playbackAbortController?.signal

    if (!abortControllerSignal || abortControllerSignal.aborted) {
      return
    }

    try {
      this.updateStatus('connecting')

      const url = this.buildAbsoluteUrl(this.camera.stream_url || '')

      switch (url.protocol) {
        case 'http:':
          url.protocol = 'ws:'
          break

        case 'https:':
          url.protocol = 'wss:'
          break
      }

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
        if (ev.wasClean) {
          this.updateStatus('disconnected')
        } else {
          consola.error('[JmuxerStreamCamera] socket close was not clean', ev)

          this.onError()
        }
      }

      this.updateRawCameraUrl(url.toString())
    } catch (e) {
      consola.error(`[JmuxerStreamCamera] failed to start playback "${this.camera.name}"`, e)

      this.onError()
    }
  }

  async onError() {
    this.updateStatus('error')

    this.closeStream()

    const playbackAbortSignal = this.playbackAbortController?.signal

    if (!playbackAbortSignal || playbackAbortSignal.aborted) {
      return
    }

    this.sleepAbortController?.abort()
    const sleepAbortController = (this.sleepAbortController = new AbortController())

    try {
      await sleep(2000, AbortSignal.any([playbackAbortSignal, sleepAbortController.signal]))

      this.loadStream()
    } catch {}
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

  startPlayback() {
    this.playbackAbortController = new AbortController()

    this.loadStream()
  }

  stopPlayback() {
    this.playbackAbortController?.abort()
    this.playbackAbortController = null

    this.updateStatus('disconnected')

    this.closeStream()

    this.cameraVideo.src = ''
  }
}
</script>
