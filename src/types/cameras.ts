export type CameraConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error'

export interface CameraNameMenuItem {
  icon: string
  text: string
  value: string
}

export type RTCConfigurationWithSdpSemantics = RTCConfiguration & {
  sdpSemantics: 'unified-plan'
}
