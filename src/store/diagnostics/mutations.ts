import type { MutationTree } from 'vuex'
import { createState } from './state'
import type { DiagnosticsState } from './types'

export const mutations = {
  /**
   * Reset state
   */
  setReset(state) {
    Object.assign(state, createState())
  },

  setWatchValues(state, payload: Record<string, unknown>) {
    state.watchValues = payload
  }
} satisfies MutationTree<DiagnosticsState>
