import { consola } from 'consola'
import Vue from 'vue'
import { Component, Emit, Prop, Ref, Watch } from 'vue-property-decorator'
import type { CameraConnectionStatus, CameraNameMenuItem } from '@/types'
import abortSignalAny from '@/util/abort-signal-any'
import sleep from '@/util/sleep'

@Component
export default class CameraMixin extends Vue {
  @Prop({ type: Object, required: true })
  readonly camera!: Moonraker.Webcam.Entry

  @Prop({ type: String })
  readonly crossorigin?: 'anonymous' | 'use-credentials' | ''

  @Ref('streamingElement')
  readonly streamingElement!: HTMLImageElement | HTMLIFrameElement | HTMLVideoElement

  cameraTransformStyle = ''
  animating = false
  status: CameraConnectionStatus = 'disconnected'
  cameraName = ''
  cameraNameMenuItems: CameraNameMenuItem[] = []
  framesPerSecond = -1
  rawCameraUrl = ''
  reconnectAbortController: AbortController | null = null
  frameRateInterval: ReturnType<typeof setInterval> | null = null

  @Watch('camera')
  onCamera() {
    if (this.isPlaybackSupported) {
      this.stopPlayback()
    }

    this.checkPlayback()
  }

  get cameraStyle() {
    return {
      transform: this.cameraTransformStyle || undefined
    }
  }

  get autoRaiseFrameEvent() {
    return true
  }

  // when `false`, playback never starts and the status is `unsupported`
  get isPlaybackSupported() {
    return true
  }

  createTransform(): string {
    const element = this.streamingElement
    const { rotation, flip_horizontal, flip_vertical } = this.camera
    const transformsArray: string[] = []

    // only a 90/270 rotation needs the element size: skip the layout read otherwise
    const scale = rotation === 0 || rotation === 180 ? 1 : this.getRotationScale(element)

    if (scale !== 1 || flip_horizontal) {
      transformsArray.push(`scaleX(${flip_horizontal ? -scale : scale})`)
    }

    if (scale !== 1 || flip_vertical) {
      transformsArray.push(`scaleY(${flip_vertical ? -scale : scale})`)
    }

    if (rotation !== 0) {
      transformsArray.push(`rotate(${rotation}deg`)
    }

    return transformsArray.join(' ')
  }

  getRotationScale(element: HTMLElement) {
    const { clientWidth, clientHeight } = element

    return clientHeight === 0 || clientWidth === 0
      ? 1
      : clientHeight < clientWidth
        ? clientHeight / clientWidth
        : clientWidth / clientHeight
  }

  updateCameraTransformStyle() {
    requestAnimationFrame(() => {
      if (!this.animating) {
        return
      }

      if (this.streamingElement) {
        this.cameraTransformStyle = this.createTransform()

        if (this.autoRaiseFrameEvent) {
          this.$emit('frame', this.streamingElement)
        }
      }

      this.updateCameraTransformStyle()
    })
  }

  created() {
    if (!this.isPlaybackSupported) {
      return
    }

    this.animating = true
    this.updateCameraTransformStyle()
  }

  mounted() {
    document.addEventListener('visibilitychange', this.checkPlayback, false)
    this.checkPlayback()
  }

  beforeDestroy() {
    this.animating = false
    document.removeEventListener('visibilitychange', this.checkPlayback)

    if (this.isPlaybackSupported) {
      this.stopPlayback()
    }

    if (this.frameRateInterval !== null) {
      clearInterval(this.frameRateInterval)
    }
  }

  checkPlayback() {
    if (!this.isPlaybackSupported) {
      this.updateStatus('unsupported')
    } else if (!document.hidden) {
      this.startPlayback()
    } else {
      this.stopPlayback()
    }
  }

  buildAbsoluteUrl(url: string) {
    const { origin } = new URL(document.URL)

    return new URL(url, origin)
  }

  @Emit('update:status')
  updateStatus(status: CameraConnectionStatus) {
    this.status = status

    this.updateFrameRateObserver()
  }

  updateFrameRateObserver() {
    if (this.frameRateInterval !== null) {
      clearInterval(this.frameRateInterval)
      this.frameRateInterval = null

      this.updateFramesPerSecond(-1)
    }

    const video = this.streamingElement

    if (this.status !== 'connected' || !(video instanceof HTMLVideoElement)) {
      return
    }

    // counts dropped frames too; restarts on reload, hence max(0)
    let reportedFrames = video.getVideoPlaybackQuality().totalVideoFrames
    let reportedTime = performance.now()

    this.frameRateInterval = setInterval(() => {
      const frames = video.getVideoPlaybackQuality().totalVideoFrames
      const time = performance.now()

      this.updateFramesPerSecond(
        Math.max(0, Math.round(((frames - reportedFrames) * 1000) / (time - reportedTime)))
      )

      reportedFrames = frames
      reportedTime = time
    }, 1000)
  }

  @Emit('update:camera-name')
  updateCameraName(cameraName: string) {
    this.cameraName = cameraName
  }

  @Emit('update:camera-name-menu-items')
  updateCameraNameMenuItems(cameraNameMenuItems: CameraNameMenuItem[]) {
    this.cameraNameMenuItems = cameraNameMenuItems
  }

  @Emit('update:frames-per-second')
  updateFramesPerSecond(framesPerSecond: number) {
    this.framesPerSecond = framesPerSecond
  }

  @Emit('update:raw-camera-url')
  updateRawCameraUrl(rawCameraUrl: string) {
    this.rawCameraUrl = rawCameraUrl
  }

  // `stopPlayback` clears the element's `src`, which raises an `error` of its own: element
  // `error` handlers ignore it with this check
  isStreamingElementCleared() {
    return !this.streamingElement.getAttribute('src')
  }

  // calls `reload` after a delay, unless `signal` aborts first; a missing or already aborted
  // `signal` skips the retry, and a newer call replaces any pending one
  async scheduleReconnect(reload: () => void, signal: AbortSignal | undefined) {
    if (!signal || signal.aborted) {
      return
    }

    this.reconnectAbortController?.abort()

    const reconnectAbortController = (this.reconnectAbortController = new AbortController())

    try {
      await sleep(2000, abortSignalAny([signal, reconnectAbortController.signal]))

      reload()
    } catch {}
  }

  startPlayback() {
    // noop
  }

  stopPlayback() {
    // noop
  }

  menuItemClick(item: CameraNameMenuItem) {
    consola.debug('Menu item click', item)
  }
}
