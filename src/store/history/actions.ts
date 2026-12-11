import type { ActionTree } from 'vuex'
import { SocketActions } from '@/api/socketActions'
import { Globals } from '@/globals'
import type { ObjectWithRequest } from '@/plugins/socketClient'
import getFilePaths from '@/util/get-file-paths'
import { isMoonrakerNotFoundError, isSocketError } from '@/util/is-socket-error'
import type { RootState } from '../types'
import {
  isFullHistoryResponse,
  partitionResolvedJobIds,
  selectMissingJobIds,
  shouldLoadAllHistory
} from './helpers'
import type { HistoryState } from './types'

let initialListPromise: Promise<unknown> | null = null
let loadAllPromise: Promise<unknown> | null = null

export const actions = {
  /**
   * Reset our store
   */
  async reset({ commit }) {
    initialListPromise = null
    loadAllPromise = null
    commit('setReset')
  },

  /**
   * Inits moonraker component
   */
  async init() {
    // Get the most recent history items.
    const pending = SocketActions.serverHistoryList({ limit: Globals.JOB_HISTORY_LOAD })
      .catch(() => undefined)
      .finally(() => {
        if (initialListPromise === pending) {
          initialListPromise = null
        }
      })

    initialListPromise = pending

    // Load the known totals.
    SocketActions.serverHistoryTotals()
  },

  async fetchMissingJobs({ commit, state, rootGetters }, payload: string[]) {
    if (!rootGetters['server/componentSupport']('history')) {
      return
    }

    if (initialListPromise) {
      await initialListPromise
    }

    const jobIds = selectMissingJobIds(payload, state.jobs, state.unresolvedJobIds)
    if (jobIds.length === 0) {
      return
    }

    if (
      loadAllPromise != null ||
      shouldLoadAllHistory(jobIds.length, state.allLoaded, Globals.JOB_HISTORY_FETCH_CHUNK)
    ) {
      commit('setAddUnresolvedJobIds', jobIds)

      if (!loadAllPromise) {
        const pending = SocketActions.serverHistoryList({ limit: 0 }).finally(() => {
          if (loadAllPromise === pending) {
            loadAllPromise = null
          }
        })

        loadAllPromise = pending
      }

      try {
        await loadAllPromise
      } catch {
        commit('setRemoveUnresolvedJobIds', jobIds)

        return
      }

      const resolvedJobIds = partitionResolvedJobIds(jobIds, state.jobs)

      if (resolvedJobIds.length > 0) {
        commit('setRemoveUnresolvedJobIds', resolvedJobIds)
      }

      return
    }

    commit('setAddUnresolvedJobIds', jobIds)

    // Chunked, one commit per chunk: a commit per job re-renders every history
    // and file table row, and hundreds of jobs then block the page for seconds.
    for (let index = 0; index < jobIds.length; index += Globals.JOB_HISTORY_FETCH_CHUNK) {
      const chunk = jobIds.slice(index, index + Globals.JOB_HISTORY_FETCH_CHUNK)

      const jobs = await Promise.all(
        chunk.map(async jobId => {
          try {
            const { job } = await SocketActions.serverHistoryGetJob(jobId, {
              suppressError: isMoonrakerNotFoundError
            })

            return job
          } catch (error) {
            if (!isSocketError(error) || !isMoonrakerNotFoundError(error)) {
              commit('setRemoveUnresolvedJobIds', [jobId])
            }

            return null
          }
        })
      )

      commit('setUpdateHistoryJobs', jobs.filter(Boolean))
    }
  },

  async clearHistoryThumbnails({ commit }, payload: string) {
    if (payload) {
      commit('setClearHistoryThumbnails', payload)
    }
  },

  /**
   * Update the store with history totals data
   */
  async onHistoryTotals({ commit }, payload: Moonraker.History.TotalsResponse) {
    if (payload) {
      commit('setHistoryTotals', payload)
    }
  },

  /**
   * Moonraker zeroes the totals; the response only carries the previous ones
   */
  async onHistoryResetTotals({ commit }) {
    commit('setResetHistoryTotals')
  },

  /**
   * Update the store with history
   */
  async onHistoryList(
    { commit, dispatch, state, rootState },
    payload: ObjectWithRequest<'server.history.list'>
  ) {
    if (!payload) {
      return
    }

    const limit = payload.__request__.params?.limit

    if (state.allLoaded && limit !== 0) {
      return
    }

    commit('setHistoryList', payload)

    const allLoaded = isFullHistoryResponse(limit, payload.jobs?.length ?? 0)

    commit('setAllLoaded', allLoaded)

    if (!allLoaded) {
      const jobIds = Object.values(rootState.files.pathContent)
        .flatMap(pathContent => pathContent?.files ?? [])
        .map(file => ('job_id' in file ? file.job_id : null))
        .filter(Boolean)

      await dispatch('fetchMissingJobs', jobIds)
    }
  },

  /**
   * History has changed, update the data.
   */
  async onHistoryChange({ commit, rootState }, payload: Moonraker.History.ChangedEvent) {
    SocketActions.serverHistoryTotals()

    if (payload) {
      switch (payload.action) {
        case 'added': {
          commit('setUpdateHistory', payload.job)

          const { rootPath, filename } = getFilePaths(payload.job.filename, 'gcodes')

          const pathContent = rootState.files.pathContent[rootPath]

          // If the file is known, then update the file metadata
          if (pathContent != null && pathContent.files.some(file => file.filename === filename)) {
            SocketActions.serverFilesMetadata(payload.job.filename, {
              suppressError: isMoonrakerNotFoundError
            })
          }

          break
        }
        case 'finished':
          commit('setUpdateHistory', payload.job)

          break
      }
    }
  },

  async onDelete({ commit }, payload: Moonraker.History.DeleteJobResponse) {
    commit('setDeleteJobs', payload.deleted_jobs)
  }
} satisfies ActionTree<HistoryState, RootState>
