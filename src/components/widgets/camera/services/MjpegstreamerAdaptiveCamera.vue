<template>
  <img
    v-show="status === 'connected'"
    ref="streamingElement"
    :src="cameraImageSource"
    :style="cameraStyle"
    :crossorigin="crossorigin"
    @load="handleImageLoad"
    @error="handleImageError"
  />
</template>

<script lang="ts">
import { consola } from 'consola'
import { Component, Mixins, Ref } from 'vue-property-decorator'
import CameraMixin from '@/mixins/camera'

const TIME_SMOOTHING = 0.6
const REQUEST_TIME_SMOOTHING = 0.1

@Component({})
export default class MjpegstreamerAdaptiveCamera extends Mixins(CameraMixin) {
  @Ref('streamingElement')
  readonly cameraImage!: HTMLImageElement

  cameraImageSource = ''
  cameraImageSourceUrl: URL | null = null
  requestStartTime = 0
  startTime = 0
  time = 0
  requestTime = 0

  get autoRaiseFrameEvent() {
    return false
  }

  handleImageLoad() {
    this.updateStatus('connected')
    this.$emit('frame', this.streamingElement)

    const fpsTarget =
      (!document.hasFocus() && this.camera.target_fps_idle) || this.camera.target_fps || 10
    const endTime = performance.now()
    const currentTime = endTime - this.startTime

    this.time = this.time * TIME_SMOOTHING + currentTime * (1.0 - TIME_SMOOTHING)

    this.startTime = endTime

    const targetTime = 1000 / fpsTarget

    const currentRequestTime = performance.now() - this.requestStartTime

    this.requestTime =
      this.requestTime * REQUEST_TIME_SMOOTHING +
      currentRequestTime * (1.0 - REQUEST_TIME_SMOOTHING)

    const timeout = Math.max(0, targetTime - this.requestTime)

    // a stop or restart before the timeout ends this refresh loop
    const abortControllerSignal = this.playbackAbortController?.signal

    setTimeout(() => {
      if (abortControllerSignal && !abortControllerSignal.aborted) {
        this.handleRefresh()
      }
    }, timeout)
  }

  // a failed snapshot ends the refresh loop: try again after a delay
  handleImageError() {
    if (this.isStreamingElementCleared()) {
      return
    }

    this.updateStatus('error')

    this.scheduleReconnect(this.updateCameraImageSource)
  }

  handleRefresh() {
    if (this.time !== 0) {
      this.updateFramesPerSecond(Math.round(1000 / this.time))
    }

    this.updateCameraImageSource()
  }

  updateCameraImageSource() {
    const url = this.cameraImageSourceUrl

    if (url) {
      url.searchParams.set('cacheBust', Date.now().toString())

      this.requestStartTime = performance.now()

      this.cameraImageSource = url.toString()
    }
  }

  loadStream() {
    try {
      this.updateStatus('connecting')

      this.cameraImageSourceUrl = this.buildAbsoluteUrl(this.camera.snapshot_url || '')

      this.time = 0
      this.startTime = performance.now()

      this.updateCameraImageSource()

      const rawUrl = this.buildAbsoluteUrl(this.camera.stream_url || '')

      rawUrl.searchParams.set('cacheBust', Date.now().toString())

      this.updateRawCameraUrl(rawUrl.toString())
    } catch (e) {
      consola.error(
        `[MjpegstreamerAdaptiveCamera] failed to start playback "${this.camera.name}"`,
        e
      )
    }
  }

  clearStreamingElement() {
    this.cameraImageSourceUrl = null
    this.cameraImageSource = ''
    this.cameraImage.src = ''
  }
}
</script>
