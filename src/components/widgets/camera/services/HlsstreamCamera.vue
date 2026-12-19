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
import Hls from 'hls.js'
import { markRaw } from 'vue'
import { Component, Ref, Mixins } from 'vue-property-decorator'
import CameraMixin from '@/mixins/camera'

@Component({})
export default class HlsstreamCamera extends Mixins(CameraMixin) {
  @Ref('streamingElement')
  readonly cameraVideo!: HTMLVideoElement

  get isPlaybackSupported() {
    return (
      Hls.isSupported() ||
      document.createElement('video').canPlayType('application/vnd.apple.mpegurl') !== ''
    )
  }

  hls: Hls | null = null
  playbackAbortController: AbortController | null = null

  loadStream() {
    this.closeStream()

    const abortControllerSignal = this.playbackAbortController?.signal

    if (!abortControllerSignal || abortControllerSignal.aborted) {
      return
    }

    try {
      this.updateStatus('connecting')

      const url = this.buildAbsoluteUrl(this.camera.stream_url || '').toString()

      if (Hls.isSupported()) {
        const hls = (this.hls = markRaw(
          new Hls({
            enableWorker: true,
            lowLatencyMode: true,
            maxLiveSyncPlaybackRate: 2,
            liveSyncDuration: 0.5,
            liveMaxLatencyDuration: 2,
            backBufferLength: 5
          })
        ))

        hls.loadSource(url)
        hls.attachMedia(this.cameraVideo)
        hls.on(Hls.Events.MEDIA_ATTACHED, () => {
          this.cameraVideo.play()
        })
        hls.on(Hls.Events.ERROR, (_, data) => {
          if (this.hls === hls && data.fatal) {
            consola.error(`[HlsstreamCamera] fatal error "${this.camera.name}"`, data)

            this.onError()
          }
        })
      } else if (this.cameraVideo.canPlayType('application/vnd.apple.mpegurl')) {
        this.cameraVideo.src = url
      }
    } catch (e) {
      consola.error(`[HlsstreamCamera] failed to start playback "${this.camera.name}"`, e)

      this.onError()
    }
  }

  handleVideoError() {
    if (this.isStreamingElementCleared()) {
      return
    }

    consola.error(`[HlsstreamCamera] video error "${this.camera.name}"`, this.cameraVideo.error)

    this.onError()
  }

  onError() {
    this.updateStatus('error')

    this.closeStream()

    this.scheduleReconnect(this.loadStream, this.playbackAbortController?.signal)
  }

  closeStream() {
    this.hls?.destroy()
    this.hls = null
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
