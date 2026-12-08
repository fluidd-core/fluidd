<template>
  <video
    ref="streamingElement"
    autoplay
    disablePictureInPicture
    playsinline
    muted
    :style="cameraStyle"
    :crossorigin="crossorigin"
    :src="cameraVideoSource"
    @play="updateStatus('connected')"
    @error="updateStatus('error')"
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

  cameraVideoSource = ''

  get autoRaiseFrameEvent() {
    return false
  }

  startPlayback() {
    try {
      this.updateStatus('connecting')

      const url = this.buildAbsoluteUrl(this.camera.stream_url || '').toString()

      this.cameraVideoSource = url

      this.updateRawCameraUrl(url)
    } catch (e) {
      consola.error(`[HtmlVideoCamera] failed to start playback "${this.camera.name}"`, e)
    }
  }

  stopPlayback() {
    this.updateStatus('disconnected')
    this.cameraVideoSource = ''
    this.cameraVideo.src = ''
  }
}
</script>
