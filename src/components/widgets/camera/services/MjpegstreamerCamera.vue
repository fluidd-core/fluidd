<template>
  <img
    v-show="status === 'connected'"
    ref="streamingElement"
    :style="cameraStyle"
    :crossorigin="crossorigin"
    @load="handleImageLoad"
    @error="handleImageError"
  />
</template>

<script lang="ts">
import { consola } from 'consola'
import { markRaw } from 'vue'
import { Component, Mixins, Ref } from 'vue-property-decorator'
import BrowserMixin from '@/mixins/browser'
import CameraMixin from '@/mixins/camera'

import type {
  MjpegWorkerResponseMessage,
  MjpegWorkerRequestMessage
} from '@/workers/mjpegStream.worker'

import MjpegWorker from '@/workers/mjpegStream.worker?ts?worker'

const TIME_SMOOTHING = 0.6

// restart the stream when no frame arrives for this long
const WATCHDOG_TIMEOUT = 10000

@Component({})
export default class MjpegstreamerCamera extends Mixins(CameraMixin, BrowserMixin) {
  @Ref('streamingElement')
  readonly cameraImage!: HTMLImageElement

  get isPlaybackSupported() {
    return !this.isWebKitBrowser
  }

  startTime = 0
  time = 0

  worker: Worker | null = null
  imageObjectUrl: string | null = null
  playbackAbortController: AbortController | null = null
  watchdogTimeout: ReturnType<typeof setTimeout> | null = null

  handleImageLoad() {
    this.updateStatus('connected')

    this.revokeImageObjectURL()
  }

  handleImageError() {
    if (this.isStreamingElementCleared()) {
      return
    }

    this.updateStatus('error')

    this.revokeImageObjectURL()
  }

  revokeImageObjectURL() {
    const imageObjectUrl = this.imageObjectUrl

    if (imageObjectUrl != null) {
      URL.revokeObjectURL(imageObjectUrl)

      this.imageObjectUrl = null
    }
  }

  resetWatchdog() {
    this.clearWatchdog()

    this.watchdogTimeout = setTimeout(() => {
      consola.warn(`[MjpegstreamerCamera] no frame for ${WATCHDOG_TIMEOUT} ms, restarting`)

      this.onError()
    }, WATCHDOG_TIMEOUT)
  }

  clearWatchdog() {
    if (this.watchdogTimeout !== null) {
      clearTimeout(this.watchdogTimeout)
      this.watchdogTimeout = null
    }
  }

  loadStream() {
    this.closeStream()

    const abortControllerSignal = this.playbackAbortController?.signal

    if (!abortControllerSignal || abortControllerSignal.aborted) {
      return
    }

    try {
      this.updateStatus('connecting')

      const url = this.buildAbsoluteUrl(this.camera.stream_url || '')

      url.searchParams.set('cacheBust', Date.now().toString())

      const worker = (this.worker = markRaw(new MjpegWorker()))

      worker.onmessage = (event: MessageEvent<MjpegWorkerResponseMessage>) => {
        const message = event.data

        switch (message.action) {
          case 'frame': {
            this.resetWatchdog()

            const endTime = performance.now()
            const currentTime = endTime - this.startTime

            this.time = this.time * TIME_SMOOTHING + currentTime * (1.0 - TIME_SMOOTHING)

            this.startTime = endTime

            if (this.time !== 0) {
              this.updateFramesPerSecond(Math.round(1000 / this.time))
            }

            this.revokeImageObjectURL()

            const blob = new Blob([message.data.buffer], { type: 'image/jpeg' })

            this.cameraImage.src = this.imageObjectUrl = URL.createObjectURL(blob)

            break
          }

          // a live stream has no end: the server stopped or restarted
          case 'done':
            consola.warn(`[MjpegstreamerCamera] stream ended "${this.camera.name}"`)

            this.onError()

            break

          case 'error':
            this.onError()

            break
        }
      }

      const message: MjpegWorkerRequestMessage = {
        action: 'start',
        url: url.toString()
      }

      this.time = 0
      this.startTime = performance.now()

      worker.postMessage(message)

      this.resetWatchdog()
    } catch (e) {
      consola.error(`[MjpegstreamerCamera] failed to start playback "${this.camera.name}"`, e)

      this.onError()
    }
  }

  onError() {
    this.updateStatus('error')

    this.closeStream()

    this.scheduleReconnect(this.loadStream, this.playbackAbortController?.signal)
  }

  // detach the handler first, so a message already queued by the old worker can't reach the
  // playback replacing it
  closeStream() {
    this.clearWatchdog()

    if (this.worker) {
      this.worker.onmessage = null
      this.worker.terminate()
      this.worker = null
    }
  }

  startPlayback() {
    this.playbackAbortController = new AbortController()

    this.loadStream()
  }

  stopPlayback() {
    this.playbackAbortController?.abort()
    this.playbackAbortController = null

    this.closeStream()
    this.revokeImageObjectURL()
    this.updateStatus('disconnected')
    this.cameraImage.src = ''
  }
}
</script>
