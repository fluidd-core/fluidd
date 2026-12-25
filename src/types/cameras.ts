export type CameraConnectionStatus =
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'error'
  | 'unsupported'

export interface CameraNameMenuItem {
  icon: string
  text: string
  value: string
}

export type RTCConfigurationWithSdpSemantics = RTCConfiguration & {
  sdpSemantics: 'unified-plan'
}
