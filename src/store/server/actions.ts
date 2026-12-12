import { consola } from 'consola'
import { gte, valid } from 'semver'
import Vue from 'vue'
import type { ActionTree } from 'vuex'
import { SocketActions } from '@/api/socketActions'
import { EventBus } from '@/eventBus'
import { Globals } from '@/globals'
import i18n from '@/plugins/i18n'
import type { ObjectWithRequest } from '@/plugins/socketClient'
import { isMoonrakerNotFoundError } from '@/util/is-socket-error'
import type { AppPushNotification } from '../notifications/types'
import type { RootState } from '../types'
import type { Peripherals, ServerState } from './types'

let retryTimeout: ReturnType<typeof setTimeout> | undefined

const scheduleServerInfoRetry = (rootState: RootState) => {
  clearTimeout(retryTimeout)

  const timeout = setTimeout(async () => {
    if (rootState.socket.status !== 'ready' && rootState.socket.status !== 'identifying') {
      if (retryTimeout === timeout) retryTimeout = undefined
      return
    }

    try {
      await SocketActions.serverInfo()
    } catch (error) {
      consola.debug('Error retrying server info', error)

      // A newer response or a full reset may have cancelled this retry.
      if (retryTimeout === timeout) {
        scheduleServerInfoRetry(rootState)
      }
    }
  }, Globals.KLIPPY_RETRY_DELAY)

  retryTimeout = timeout
}

export const actions = {
  /**
   * Reset our store
   */
  async reset({ commit }) {
    clearTimeout(retryTimeout)
    retryTimeout = undefined
    commit('setReset')
  },

  async resetKlippy({ commit, rootState }) {
    commit('setResetKlippy')

    // Klippy can restart without losing the Moonraker connection.
    // Keep recovery active even if the restart or immediate refresh fails.
    if (retryTimeout === undefined) {
      scheduleServerInfoRetry(rootState)
    }
  },

  /**
   * Init moonraker components.
   * During app init, we want to initially init these once, irrelevant
   * of klippy's state. After that, we'd only ever init once more if
   * klippy is connected.
   */
  async initComponents({ dispatch }, payload: Moonraker.Server.InfoResponse) {
    if (payload.components && payload.components.length > 0) {
      const promises = Object.values(Globals.MOONRAKER_COMPONENTS).map(component =>
        payload.components.includes(component.name)
          ? dispatch(component.dispatch, undefined, { root: true })
          : null
      )

      await Promise.all(promises)
    }
  },

  async notifyOldMoonraker({ dispatch }) {
    await dispatch(
      'notifications/pushNotification',
      {
        id: 'old-moonraker',
        title: 'Moonraker',
        description: i18n.t('app.version.label.old_component_version', {
          name: 'Moonraker',
          version: Globals.MOONRAKER_MIN_VERSION
        }),
        to: '/settings#versions',
        btnText: i18n.t('app.version.btn.view_versions'),
        type: 'warning',
        merge: true
      },
      { root: true }
    )
  },

  async checkMoonrakerMinVersion({ state, dispatch }) {
    const moonrakerVersion = state.info.moonraker_version || '?'

    const fullMoonrakerVersion = moonrakerVersion.includes('-')
      ? moonrakerVersion
      : `${moonrakerVersion}-0`

    if (
      valid(fullMoonrakerVersion) &&
      valid(Globals.MOONRAKER_MIN_VERSION) &&
      !gte(fullMoonrakerVersion, Globals.MOONRAKER_MIN_VERSION)
    ) {
      await dispatch('notifyOldMoonraker')
    }
  },

  /**
   * On server info
   */
  async onServerInfo(
    { commit, dispatch, state, rootState },
    payload: Moonraker.Server.InfoResponse
  ) {
    const klippyStateChanged = payload.klippy_state !== state.info.klippy_state

    clearTimeout(retryTimeout)
    retryTimeout = undefined

    if (payload.klippy_connected) {
      // Klippy can be connected before Moonraker registers its RPC methods.
      const options = {
        suppressError: payload.klippy_state === 'startup' ? isMoonrakerNotFoundError : undefined
      }

      SocketActions.printerInfo(options).catch(error => {
        consola.debug('Error requesting printer info', error)
      })

      if (klippyStateChanged) {
        SocketActions.printerObjectsList(options).catch(error => {
          consola.debug('Error requesting printer objects', error)
        })
      }
    }

    if (payload.components.length > 0 && state.info.components.length === 0) {
      dispatch('initComponents', payload).catch(error => {
        consola.debug('Error initializing Moonraker components', error)
      })
    }

    commit('setServerInfo', payload)

    if (klippyStateChanged) {
      dispatch('extensions/onKlippyStateChanged', undefined, { root: true })
    }

    dispatch('checkMoonrakerMinVersion')

    if (payload.klippy_state !== 'ready') {
      scheduleServerInfoRetry(rootState)
    }
  },

  /**
   * Gives us moonrakers configuration./
   */
  async onServerConfig({ commit }, payload: Moonraker.Server.ConfigResponse) {
    if (payload.config) {
      commit('setServerConfig', payload.config)
    }
  },

  async onLogsRollOver(_, payload: Moonraker.Server.LogsRolloverResponse) {
    if (payload.failed && Object.keys(payload.failed).length > 0) {
      const message = Object.values(payload.failed).join('\n')

      EventBus.$emit(message, { type: 'error' })
    } else if (payload.rolled_over && payload.rolled_over.length) {
      const applications = payload.rolled_over.map(Vue.$filters.prettyCase).join(', ')
      const message = i18n.tc('app.general.msg.rolledover_logs', 0, { applications })

      EventBus.$emit(message, { type: 'success' })
    }
  },

  async onMachineProcStats(
    { commit, dispatch },
    payload: Moonraker.ProcStats.Response | Moonraker.ProcStats.UpdateEvent
  ) {
    if ('throttled_state' in payload && payload.throttled_state) {
      await dispatch('onMachineThrottledState', payload.throttled_state)
    }
    commit('setMoonrakerStats', payload)

    // Add a chart entry
    await dispatch('charts/onMoonrakerStats', payload.moonraker_stats, { root: true })
  },

  async onMachineSystemInfo({ commit }, payload: Moonraker.Machine.SystemInfoResponse) {
    commit('setSystemInfo', payload)
  },

  async onMachinePeripherals({ commit }, payload: Partial<Peripherals>) {
    commit('setMachinePeripherals', payload)
  },

  async onMachinePeripheralsCanbus(
    { commit },
    payload: ObjectWithRequest<'machine.peripherals.canbus'>
  ) {
    const canbusInterface = payload.__request__.params?.interface ?? 'can0'

    commit('setMachinePeripheralsCanbus', { canbusInterface, can_uuids: payload.can_uuids })
  },

  async onServiceStateChanged({ commit }, payload: Moonraker.Machine.ServiceState) {
    commit('setServiceState', payload)
  },

  async onMachineThrottledState(
    { commit, dispatch, state, rootState },
    payload: Moonraker.ProcStats.ThrottledState
  ) {
    if (payload) {
      // If we have a throttled condition.
      if (rootState.config.uiSettings.warnings.warnOnCpuThrottled) {
        // Fire notifications.
        payload.flags.forEach(flag => {
          // Only apply a notification if the flag changed state.
          if (state.throttled_state && !state.throttled_state.flags.includes(flag)) {
            const previousEvent = flag.toLowerCase().startsWith('previously')
            let n: AppPushNotification = {
              id: flag,
              title: flag,
              description: i18n.t('app.general.msg.throttled_warning').toString(),
              to: 'https://www.raspberrypi.com/documentation/computers/raspberry-pi.html#frequency-management-and-thermal-control',
              type: previousEvent ? 'info' : 'error',
              snackbar: !previousEvent, // Snackbar only if not a previously encountered event.
              merge: true, // Merge if it was a previously encountered event.
              clear: !previousEvent, // Dont allow the user to clear if it was a previously encountered event.
              noCount: previousEvent // Dont add to the counter if it was a previously encountered event.
            }

            // Add the temperature icon.
            if (
              (flag === 'Temperature Limit Active' || flag === 'Frequency Capped') &&
              state.cpu_temp
            ) {
              n = {
                ...n,
                suffix: `${state.cpu_temp.toFixed(0)}<small>°C</small>`,
                suffixIcon: '$tempError'
              }
            }

            // Not a previous event, adjust the description.
            if (!previousEvent) {
              n = {
                ...n,
                description: i18n.t('app.printer.msg.possible_print_failure').toString()
              }
            }

            dispatch('notifications/pushNotification', n, { root: true })
          }
        })
      }

      commit('setMoonrakerStats', { throttled_state: payload })
    }
  }
} satisfies ActionTree<ServerState, RootState>
