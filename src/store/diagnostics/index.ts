import type { Module } from 'vuex'
import type { RootState } from '../types'
import { actions } from './actions'
import { mutations } from './mutations'
import { createState } from './state'
import type { DiagnosticsState } from './types'

export const diagnostics = {
  namespaced: true,
  state: createState,
  actions,
  mutations
} satisfies Module<DiagnosticsState, RootState>
