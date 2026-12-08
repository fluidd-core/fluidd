import { consola } from 'consola'
import Vue, { type CSSProperties } from 'vue'
import { Component, Emit, Prop, Ref, Watch } from 'vue-property-decorator'
import type { CameraConnectionStatus, CameraNameMenuItem } from '@/types'
import getCameraLayout, { type CameraLayout } from '@/util/get-camera-layout'
import getSourceSize from '@/util/get-source-size'

@Component
export default class CameraMixin extends Vue {
  @Prop({ type: Object, required: true })
  readonly camera!: Moonraker.Webcam.Entry

  @Prop({ type: String })
  readonly crossorigin?: 'anonymous' | 'use-credentials' | ''

  @Ref('streamingElement')
  readonly streamingElement!: HTMLImageElement | HTMLIFrameElement | HTMLVideoElement

  cameraTransformStyle = ''
  sourceWidth = 0
  sourceHeight = 0
  animating = false
  status: CameraConnectionStatus = 'disconnected'
  cameraName = ''
  cameraNameMenuItems: CameraNameMenuItem[] = []
  framesPerSecond = -1
  rawCameraUrl = ''

  @Watch('camera')
  onCamera() {
    this.sourceWidth = 0
    this.sourceHeight = 0
    this.stopPlayback()
    this.checkPlayback()
  }

  get apiUrl(): string {
    return this.$typedState.config.apiUrl
  }

  get cameraLayout(): CameraLayout | null {
    return getCameraLayout(
      this.sourceWidth,
      this.sourceHeight,
      this.camera.rotation ?? 0,
      this.$typedState.config.uiSettings.general.cameraPortraitSize
    )
  }

  @Watch('cameraLayout')
  @Emit('update:camera-layout')
  onCameraLayout(cameraLayout: CameraLayout | null) {
    return cameraLayout
  }

  get cameraStyle(): CSSProperties {
    const layout = this.cameraLayout
    const transform = this.cameraTransformStyle

    if (!layout) {
      return {
        transform: transform || undefined
      }
    }

    if (!layout.element) {
      return {
        width: '100%',
        height: '100%',
        transform: transform || undefined
      }
    }

    return {
      position: 'absolute',
      top: '50%',
      left: '50%',
      width: `${layout.element.widthPercent}%`,
      height: `${layout.element.heightPercent}%`,
      maxWidth: 'none',
      maxHeight: 'none',
      transform: `translate(-50%, -50%) ${transform}`
    }
  }

  get autoRaiseFrameEvent() {
    return true
  }

  createTransform(): string {
    const { rotation, flip_horizontal, flip_vertical } = this.camera
    const transformsArray: string[] = []

    if (flip_horizontal) {
      transformsArray.push('scaleX(-1)')
    }

    if (flip_vertical) {
      transformsArray.push('scaleY(-1)')
    }

    if (rotation) {
      transformsArray.push(`rotate(${rotation}deg)`)
    }

    return transformsArray.join(' ')
  }

  updateSourceSize() {
    const size = getSourceSize(this.streamingElement, this.camera.aspect_ratio)

    // keep the last known size while the next frame loads
    if (size) {
      this.sourceWidth = size.width
      this.sourceHeight = size.height
    }
  }

  updateCameraTransformStyle() {
    requestAnimationFrame(() => {
      if (!this.animating) {
        return
      }

      if (this.streamingElement) {
        this.cameraTransformStyle = this.createTransform()
        this.updateSourceSize()

        if (this.autoRaiseFrameEvent) {
          this.$emit('frame', this.streamingElement)
        }
      }

      this.updateCameraTransformStyle()
    })
  }

  created() {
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
    if (!document.hidden) {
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
