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
import { Component, Mixins, Ref } from 'vue-property-decorator'
import CameraMixin from '@/mixins/camera'

@Component({})
export default class Uv4LMjpegCamera extends Mixins(CameraMixin) {
  @Ref('streamingElement')
  readonly cameraImage!: HTMLImageElement

  cameraImageSource = ''

  loadStream() {
    this.updateStatus('connecting')

    const url = this.buildAbsoluteUrl(this.camera.stream_url || '')

    url.searchParams.set('cacheBust', Date.now().toString())

    this.cameraImageSource = url.toString()

    this.updateRawCameraUrl(this.cameraImageSource)
  }

  handleImageError() {
    if (this.isStreamingElementCleared()) {
      return
    }

    // a new `cacheBust` makes the retry a fresh request
    this.onError()
  }

  clearStreamingElement() {
    this.cameraImageSource = ''
    this.cameraImage.src = ''
  }
}
</script>
