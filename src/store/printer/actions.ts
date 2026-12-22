import { consola } from 'consola'
import { gte, valid } from 'semver'
import Vue from 'vue'
import type { ActionTree } from 'vuex'
import { SocketActions } from '@/api/socketActions'
import i18n from '@/plugins/i18n'
import sandboxedEval from '@/plugins/sandboxedEval'
import type { DiagnosticsCardContainer } from '@/store/diagnostics/types'
import {
  handleAddChartEntry,
  handleAddSensorChartEntry,
  handleSystemStatsChange,
  handleMcuStatsChange
} from '../chart_helpers'
import {
  handlePrintStateChange,
  handleCurrentFileChange,
  handleTrinamicDriversChange
} from '../helpers'
import type { RootState } from '../types'
import type { KlippyApp, PrinterState } from './types'

const evalCollectors = async (
  printer: Klipper.PrinterState,
  collectors: string[]
): Promise<Record<string, unknown>> => {
  try {
    const data = (await sandboxedEval(
      `
    const { printer, collectors } = context
    const result = {}

    for (const collector of collectors) {
      try {
        result[collector] = eval(collector)
      } catch (e) {
        result[collector] = String(e || 'Unknown Error')
      }
    }

    return result
  `,
      {
        feature: 'metrics',
        context: {
          printer,
          collectors
        }
      }
    )) as Record<string, unknown>

    return data
  } catch (e) {
    const error = String(e || 'Unknown Error')

    return Object.fromEntries(collectors.map(collector => [collector, error]))
  }
}

export const actions = {
  /**
   * Reset our store
   */
  async reset({ commit }) {
    commit('setReset')
  },

  async manualProbeDialogOpen({ commit }, payload: boolean) {
    commit('setManualProbeDialogOpen', payload)
  },

  async bedScrewsAdjustDialogOpen({ commit }, payload: boolean) {
    commit('setBedScrewsAdjustDialogOpen', payload)
  },

  async screwsTiltAdjustDialogOpen({ commit }, payload: boolean) {
    commit('setScrewsTiltAdjustDialogOpen', payload)
  },

  async probeAccuracyDialogOpen({ commit }, payload: boolean) {
    commit('setProbeAccuracyDialogOpen', payload)
  },

  async forceMoveEnabled({ commit }, payload: boolean) {
    commit('setForceMoveEnabled', payload)
  },

  async checkKlipperMinVersion({ state, getters, dispatch }) {
    const klipperVersion = state.info?.software_version ?? '?'

    const fullKlipperVersion = klipperVersion.includes('-') ? klipperVersion : `${klipperVersion}-0`

    const klippyApp: KlippyApp = getters['getKlippyApp']

    if (
      valid(klipperVersion) &&
      valid(klippyApp.minVersion) &&
      !gte(fullKlipperVersion, klippyApp.minVersion)
    ) {
      const klippyAppName = Vue.$filters.prettyCase(klippyApp.name)

      dispatch(
        'notifications/pushNotification',
        {
          id: `old-klipper-${klipperVersion}`,
          title: klippyAppName,
          description: i18n.t('app.version.label.old_component_version', {
            name: klippyAppName,
            version: klippyApp.minVersion
          }),
          to: '/settings#versions',
          btnText: i18n.t('app.version.btn.view_versions'),
          type: 'warning',
          merge: true
        },
        { root: true }
      )
    }
  },

  /**
   * Printer Info
   */
  async onPrinterInfo({ commit, dispatch }, payload: Moonraker.KlippyApis.Info) {
    commit('setPrinterInfo', payload)

    dispatch('checkKlipperMinVersion')
  },

  /**
   * Query endstops
   */
  async onQueryEndstops({ commit }, payload: Moonraker.KlippyApis.QueryEndstopsStatusResponse) {
    // printer.query_endstops state is not updating, so we use the response here to do it manually

    const queryEndstops: Klipper.QueryEndstopsState = {
      last_query: {}
    }

    for (const key in payload) {
      queryEndstops.last_query[key] = +(payload[key] === 'TRIGGERED')
    }

    commit('setSocketNotify', { query_endstops: queryEndstops })
  },

  /**
   * Print cancelled confirmation.
   * Fires as a part of a socket action.
   */
  async onPrintCancel() {
    consola.debug('Print Cancelled')
  },

  /**
   * Print paused confirmation.
   * Fires as a part of a socket action.
   */
  async onPrintPause() {
    consola.debug('Print Paused')
  },

  /**
   * Print resumed confirmation.
   * Fires as a part of a socket action.
   */
  async onPrintResume() {
    consola.debug('Print Resumed')
  },

  /**
   * Print start confirmation.
   * Fires as a watch on a printer state change.
   */
  async onPrintStart(_, payload: Partial<Klipper.PrinterState>) {
    consola.debug('Print start detected', payload)
  },

  /**
   * Print end confirmation.
   * Fires as a watch on a printer state change.
   */
  async onPrintEnd(_, payload: Partial<Klipper.PrinterState>) {
    consola.debug('Print end detected', payload)
  },

  /**
   * ==========================================================================
   *  Non specific socket requests
   * ==========================================================================
   */

  /**
   * Builds the subscription map from the printer object list and subscribes to updates.
   */
  async onPrinterObjectsList(_, payload: Moonraker.KlippyApis.ObjectsListResponse) {
    // Given our object list, subscribe to any data we'd want constant updates for
    // and prepopulate our store.
    const subscriptions: Record<string, null> = {}

    for (const key of payload.objects) {
      if (key === 'menu' || key.startsWith('menu ')) {
        continue
      }

      subscriptions[key] = null
    }

    SocketActions.printerObjectsSubscribe(subscriptions)
  },

  async onPrinterObjectsSubscribe({ commit, dispatch }, payload: { status: Klipper.PrinterState }) {
    // Initial printer status
    const status = payload.status

    if (status.screws_tilt_adjust != null) {
      status.screws_tilt_adjust = {
        ...status.screws_tilt_adjust,
        error: false,
        max_deviation: null,
        results: {}
      }
    }

    if (status.probe_accuracy != null) {
      status.probe_accuracy = {
        ...status.probe_accuracy,
        samples: []
      }
    }

    if (status.query_endstops != null) {
      status.query_endstops = {
        ...status.query_endstops,
        last_query: {}
      }
    }

    if (status.toolhead != null) {
      if (status.toolhead.max_accel_to_decel != null) {
        status.toolhead.minimum_cruise_ratio = null
      } else {
        status.toolhead.max_accel_to_decel = null
      }
    }

    // Accept notifications, and commit the first subscribe.
    commit('socket/setAcceptNotifications', true, { root: true })
    await dispatch('onNotifyStatusUpdate', status)

    SocketActions.serverGcodeStore()
    SocketActions.printerGcodeHelp()
    SocketActions.serverTemperatureStore()
  },

  /**
   * ==========================================================================
   * Automated notifications via socket
   * Note that klipper will send an update every 250ms, if the data CHANGED.
   * This applies per object subscribed - which can add up.
   * ==========================================================================
   */

  /** Automated notify events via socket */
  async onNotifyStatusUpdate(
    { rootState, commit, getters, dispatch, rootGetters },
    payload: Partial<Klipper.PrinterState>
  ) {
    // TODO: We potentially get many updates here.
    // Consider caching the updates and sending them every <interval>.
    // We don't want to miss an update - but also don't need all of them
    // so quickly.

    // Do NOT accept notification updates until our subscribe comes back.
    // This is because moonraker currently sends notification updates
    // prior to subscribing on browser refresh.
    if (payload && rootState.socket.acceptingNotifications) {
      // Detect a printing state change.
      // We do this prior to commiting the notify so we can
      // compare the before and after.
      handleCurrentFileChange(payload, rootState)
      handlePrintStateChange(payload, rootState, dispatch)
      handleSystemStatsChange(payload, rootState, commit)
      handleMcuStatsChange(payload, rootState, commit)
      handleTrinamicDriversChange(payload, rootState, dispatch, getters)

      // One commit for the whole flush
      commit('setSocketNotify', payload)

      // Add a temp chart entry
      const retention: number = rootGetters['charts/getChartRetention']
      handleAddChartEntry(retention, rootState, commit, getters)
      handleAddSensorChartEntry(rootState, commit)
      dispatch('onDiagnosticsMetricsUpdate')
    }
  },

  async onFastNotifyStatusUpdate(
    { rootState, commit, dispatch },
    payload: Partial<Klipper.PrinterState>
  ) {
    // Do NOT accept updates until our subscribe comes back.
    // This is because moonraker currently sends notification updates
    // prior to subscribing on browser refresh.
    if (payload && rootState.socket.acceptingNotifications) {
      commit('setSocketNotify', payload)
      dispatch('onDiagnosticsMetricsUpdate')
    }
  },

  async onDiagnosticsMetricsUpdate({ state, rootState, commit }) {
    if (!rootState.config.uiSettings.general.enableDiagnostics) {
      return
    }

    const layout = rootState.layout.layouts.diagnostics as DiagnosticsCardContainer
    const allCards = Object.values(layout).flat()

    const chartMetrics = allCards
      .filter(card => card.type === 'chart')
      .flatMap(card => card.axes)
      .filter(axis => axis.enabled)
      .flatMap(axis => axis.metrics)

    if (chartMetrics.length > 0) {
      const collectors = [...new Set(chartMetrics.map(metric => metric.collector))]

      const data = await evalCollectors(state.printer, collectors)

      // Non-numeric collector results become a gap (NaN).
      const values: Record<string, number> = {}
      for (const collector of collectors) {
        const value = data[collector]
        values[collector] = typeof value === 'number' ? value : Number.NaN
      }

      commit(
        'charts/setChartEntry',
        {
          bucket: 'diagnostics',
          time: Date.now(),
          values
        },
        { root: true }
      )
    }

    const watchMetrics = allCards
      .filter(card => card.type === 'watches')
      .flatMap(card => card.metrics)

    if (watchMetrics.length > 0) {
      const collectors = [...new Set(watchMetrics.map(metric => metric.collector))]

      const data = await evalCollectors(state.printer, collectors)

      commit('diagnostics/setWatchValues', data, { root: true })
    }
  }
} satisfies ActionTree<PrinterState, RootState>
