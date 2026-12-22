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
import { Component, Mixins, Ref } from 'vue-property-decorator'
import CameraMixin from '@/mixins/camera'

@Component({})
export default class HtmlVideoCamera extends Mixins(CameraMixin) {
  @Ref('streamingElement')
  readonly cameraVideo!: HTMLVideoElement

  get autoRaiseFrameEvent() {
    return false
  }

  handleVideoError() {
    if (this.isStreamingElementCleared()) {
      return
    }

    consola.error(`[HtmlVideoCamera] video error "${this.camera.name}"`, this.cameraVideo.error)

    this.updateStatus('error')

    this.scheduleReconnect(this.reloadVideo)
  }

  // the source is unchanged, so reload it: setting the same `src` again would be a no-op
  reloadVideo() {
    this.updateStatus('connecting')

    this.cameraVideo.load()
  }

  loadStream() {
    try {
      this.updateStatus('connecting')

      const url = this.buildAbsoluteUrl(this.camera.stream_url || '').toString()

      this.cameraVideo.src = url

      this.updateRawCameraUrl(url)
    } catch (e) {
      consola.error(`[HtmlVideoCamera] failed to start playback "${this.camera.name}"`, e)
    }
  }

  clearStreamingElement() {
    this.cameraVideo.src = ''
  }
}
</script>
