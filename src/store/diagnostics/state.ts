import type { DiagnosticsState } from './types'

export const createState = (): DiagnosticsState => {
  return {
    watchValues: {}
  }
}
