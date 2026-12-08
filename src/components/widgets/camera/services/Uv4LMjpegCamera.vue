<template>
  <img
    v-show="status === 'connected'"
    ref="streamingElement"
    :src="cameraImageSource"
    :style="cameraStyle"
    :crossorigin="crossorigin"
    @load="updateStatus('connected')"
    @error="handleImageError"
  />
</template>

<script lang="ts">
import { consola } from 'consola'
import { Component, Mixins, Ref } from 'vue-property-decorator'
import CameraMixin from '@/mixins/camera'

@Component({})
export default class Uv4LMjpegCamera extends Mixins(CameraMixin) {
  @Ref('streamingElement')
  readonly cameraImage!: HTMLImageElement

  cameraImageSource = ''
  playbackAbortController: AbortController | null = null

  loadStream() {
    const abortControllerSignal = this.playbackAbortController?.signal

    if (!abortControllerSignal || abortControllerSignal.aborted) {
      return
    }

    try {
      this.updateStatus('connecting')

      const url = this.buildAbsoluteUrl(this.camera.stream_url || '')

      url.searchParams.set('cacheBust', Date.now().toString())

      this.cameraImageSource = url.toString()

      this.updateRawCameraUrl(this.cameraImageSource)
    } catch (e) {
      consola.error(`[Uv4LMjpegCamera] failed to start playback "${this.camera.name}"`, e)
    }
  }

  handleImageError() {
    // `stopPlayback` clears `src`, which raises an error of its own
    if (!this.cameraImage.getAttribute('src')) {
      return
    }

    this.updateStatus('error')

    // a new `cacheBust` makes the retry a fresh request
    this.scheduleReconnect(this.loadStream, this.playbackAbortController?.signal)
  }

  startPlayback() {
    this.playbackAbortController = new AbortController()

    this.loadStream()
  }

  stopPlayback() {
    this.playbackAbortController?.abort()
    this.playbackAbortController = null

    this.updateStatus('disconnected')
    this.cameraImageSource = ''
    this.cameraImage.src = ''
  }
}
</script>
