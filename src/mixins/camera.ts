import { consola } from 'consola'
import Vue from 'vue'
import { Component, Emit, Prop, Ref, Watch } from 'vue-property-decorator'
import type { CameraConnectionStatus, CameraNameMenuItem } from '@/types'
import abortSignalAny from '@/util/abort-signal-any'
import sleep from '@/util/sleep'

const allowedProtocols = new Set(['http:', 'https:', 'ws:', 'wss:'])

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
  playbackAbortController: AbortController | null = null
  reconnectAbortController: AbortController | null = null
  frameRateInterval: ReturnType<typeof setInterval> | null = null

  @Watch('camera')
  onCamera() {
    this.stopPlayback()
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
      transformsArray.push(`rotate(${rotation}deg)`)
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
    this.stopPlayback()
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

  startPlayback() {
    this.playbackAbortController = new AbortController()

    try {
      this.loadStream(this.playbackAbortController.signal)
    } catch (e) {
      consola.error(`[CameraMixin] failed to start playback "${this.camera.name}"`, e)

      this.updateStatus('error')
    }
  }

  stopPlayback() {
    if (!this.isPlaybackSupported) {
      return
    }

    this.playbackAbortController?.abort()
    this.playbackAbortController = null

    this.updateStatus('disconnected')
    this.closeStream()
    this.clearStreamingElement()
  }

  buildAbsoluteUrl(url: string) {
    const { origin } = new URL(document.URL)

    const absoluteUrl = new URL(url, origin)

    // a `javascript:` URL would run in Fluidd's origin
    if (!allowedProtocols.has(absoluteUrl.protocol)) {
      throw new Error(`Unsupported camera URL protocol "${absoluteUrl.protocol}"`)
    }

    return absoluteUrl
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

  // clearing `src` raises an `error` to ignore; a missing `src` is normal with ManagedMediaSource
  isStreamingElementCleared() {
    return this.streamingElement.getAttribute('src') === ''
  }

  onError() {
    this.updateStatus('error')
    this.closeStream()
    this.scheduleReconnect(this.loadStream)
  }

  // skipped if the playback stops first; a newer call replaces a pending one
  async scheduleReconnect(reload: (signal: AbortSignal) => void) {
    const signal = this.playbackAbortController?.signal

    if (!signal) {
      return
    }

    this.reconnectAbortController?.abort()

    const reconnectAbortController = (this.reconnectAbortController = new AbortController())

    try {
      await sleep(2000, abortSignalAny([signal, reconnectAbortController.signal]))

      if (!signal.aborted) {
        reload(signal)
      }
    } catch {}
  }

  // hooks for the services to override
  loadStream(_signal: AbortSignal) {
    // noop
  }

  closeStream() {
    // noop
  }

  clearStreamingElement() {
    // noop
  }

  menuItemClick(item: CameraNameMenuItem) {
    consola.debug('Menu item click', item)
  }
}
