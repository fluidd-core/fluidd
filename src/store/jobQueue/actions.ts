import type { ActionTree } from 'vuex'
import { SocketActions } from '@/api/socketActions'
import getFilePaths from '@/util/get-file-paths'
import { isMoonrakerNotFoundError } from '@/util/is-moonraker-error'
import type { RootState } from '../types'
import type { JobQueueState } from './types'

export const actions = {
  async reset({ commit }) {
    commit('setReset')
  },

  async init() {
    SocketActions.serverJobQueueStatus()
  },

  async updateJobsMetadata({ state, rootState }) {
    const pathFilenames = new Set(state.queuedJobs.map(job => job.filename))

    for (const pathFilename of pathFilenames) {
      const { rootPath, filename } = getFilePaths(pathFilename, 'gcodes')

      const pathContent = rootState.files.pathContent[rootPath]

      if (pathContent == null || !pathContent.files.some(file => file.filename === filename)) {
        SocketActions.serverFilesMetadata(pathFilename, { suppressError: isMoonrakerNotFoundError })
      }
    }
  },

  async onJobQueueStatus({ commit, dispatch }, payload: Moonraker.JobQueue.StatusResponse) {
    if (payload) {
      commit('setQueueState', payload.queue_state)
      commit('setQueuedJobs', payload.queued_jobs)

      dispatch('updateJobsMetadata')
    }
  },

  async onJobQueueChanged({ commit, dispatch }, payload: Moonraker.JobQueue.ChangedEvent) {
    if (payload) {
      const { queue_state, updated_queue } = payload

      if (queue_state) {
        commit('setQueueState', queue_state)
      }

      if (updated_queue != null) {
        commit('setQueuedJobs', updated_queue)

        dispatch('updateJobsMetadata')
      }
    }
  }
} satisfies ActionTree<JobQueueState, RootState>
