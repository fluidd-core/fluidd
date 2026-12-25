<template>
  <iframe
    ref="streamingElement"
    style="border: none; width: 100%"
    :style="{
      'aspect-ratio': (camera.aspect_ratio || '16:9').replace(':', '/'),
      ...cameraStyle
    }"
    @load="handleLoad"
    @error="updateStatus('error')"
  />
</template>

<script lang="ts">
import { Component, Ref, Mixins } from 'vue-property-decorator'
import CameraMixin from '@/mixins/camera'

@Component({})
export default class IframeCamera extends Mixins(CameraMixin) {
  @Ref('streamingElement')
  readonly cameraIframe!: HTMLIFrameElement

  loadStream() {
    this.updateStatus('connecting')

    const url = this.buildAbsoluteUrl(this.camera.stream_url || '').toString()

    this.cameraIframe.src = url

    this.updateRawCameraUrl(url)
  }

  handleLoad() {
    if (!this.isStreamingElementCleared()) {
      this.updateStatus('connected')
    }
  }

  clearStreamingElement() {
    this.cameraIframe.src = ''
  }
}
</script>
