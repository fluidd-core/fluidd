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

  cameraVideoSource = ''
  playbackAbortController: AbortController | null = null

  get autoRaiseFrameEvent() {
    return false
  }

  handleVideoError() {
    // `stopPlayback` clears `src`, which raises an error of its own
    if (!this.cameraVideo.getAttribute('src')) {
      return
    }

    consola.error(`[HtmlVideoCamera] video error "${this.camera.name}"`, this.cameraVideo.error)

    this.updateStatus('error')

    this.scheduleReconnect(this.reloadVideo, this.playbackAbortController?.signal)
  }

  // the source is unchanged, so reload it: setting the same `src` again would be a no-op
  reloadVideo() {
    this.updateStatus('connecting')

    this.cameraVideo.load()
  }

  startPlayback() {
    this.playbackAbortController = new AbortController()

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
    this.playbackAbortController?.abort()
    this.playbackAbortController = null

    this.updateStatus('disconnected')
    this.cameraVideoSource = ''
    this.cameraVideo.src = ''
  }
}
</script>
