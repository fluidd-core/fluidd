import { TinyColor } from '@ctrl/tinycolor'
import { v4 as uuidv4 } from 'uuid'
import type { ActionTree } from 'vuex'
import { SocketActions } from '@/api/socketActions'
import { Waits } from '@/globals'
import { loadLocaleMessagesAsync } from '@/plugins/i18n'
import vuetify, { loadVuetifyLocaleAsync } from '@/plugins/vuetify'
import dbKey from '@/util/db-key'
import type { FileFilterType } from '../files/types'
import type { RootState } from '../types'
import type {
  ConfigState,
  SaveByPath,
  InitConfig,
  InstanceConfig,
  TemperaturePreset,
  UiSettings,
  ThemeConfig,
  ConfiguredTableHeader
} from './types'

export const actions = {
  /**
   * Reset our store
   */
  async reset({ commit }) {
    commit('setReset')
  },

  /**
   * Init any file configs we may have.
   */
  async initUiSettings({ commit, dispatch, state, getters }, payload: Partial<UiSettings>) {
    commit('setInitUiSettings', payload)

    const instance: InstanceConfig | undefined = getters.getCurrentInstance
    const loadedName = payload.general?.instanceName
    // Restored backups are not validated, and a non-string name breaks the instances sort
    if (instance && typeof loadedName === 'string' && loadedName && instance.name !== loadedName) {
      commit('setUpdateInstanceName', {
        apiUrl: instance.apiUrl,
        name: loadedName
      })
    }

    // Vuetify sometimes fails to apply the changes in a single operation but
    // doing it twice fixes it
    dispatch('onThemeChange', state.uiSettings.theme)
    dispatch('onThemeChange', state.uiSettings.theme)

    // Set the correct language.
    if (payload.general && payload.general.locale) {
      dispatch('onLocaleChange', payload.general.locale)
    }
  },

  async onThemeChange(_, payload: ThemeConfig) {
    const vuetifyTheme = vuetify.framework.theme

    vuetifyTheme.dark = payload.isDark
    vuetifyTheme.currentTheme.primary = payload.color
    vuetifyTheme.currentTheme['primary-offset'] = new TinyColor(payload.color)
      .desaturate(5)
      .darken(10)
      .toHexString()
    vuetifyTheme.themes.dark.logo = payload.logo.light
    vuetifyTheme.themes.light.logo = payload.logo.dark
  },

  /**
   * Sets, and saves a locale change.
   */
  async onLocaleChange({ dispatch, state }, payload: string) {
    dispatch('wait/addWait', Waits.onLoadLanguage, { root: true })

    try {
      const locale = await loadLocaleMessagesAsync(payload === 'default' ? null : payload)

      await loadVuetifyLocaleAsync(locale)

      if (state.uiSettings.general.locale !== payload) {
        dispatch('saveByPath', {
          path: 'uiSettings.general.locale',
          value: payload === 'default' ? payload : locale,
          server: true
        })
      }
    } finally {
      dispatch('wait/removeWait', Waits.onLoadLanguage, { root: true })
    }
  },

  /**
   * Initializes our config based on the host and local storage, and sets our API config.
   */
  async initConfig({ commit }, payload: InitConfig) {
    commit('setInitApiConfig', payload.apiConfig)
    commit('setInitHostConfig', payload.hostConfig)
    commit('setInitInstances', payload.apiConfig)
  },

  /**
   * Removes a known instance
   */
  async removeInstance({ commit }, payload: InstanceConfig) {
    commit('setRemoveInstance', payload)
  },

  /**
   * Updates a known instance
   */
  async updateInstance({ commit, dispatch, state, getters }, value: string) {
    // First, update the name in ui settings.
    dispatch('saveByPath', {
      path: 'uiSettings.general.instanceName',
      value,
      server: true
    })

    // Now, find the instance in our instance list and update there.
    const instance: InstanceConfig | undefined = getters.getCurrentInstance
    if (instance) {
      commit('setUpdateInstanceName', {
        apiUrl: instance.apiUrl,
        name: state.uiSettings.general.instanceName
      })
    }
  },

  /**
   * Saves keys to config. Assumes a root[key] structure
   * under state.config.
   */
  async saveByPath({ commit }, config: SaveByPath) {
    commit('setSaveByPath', config)
    if (config.server) {
      SocketActions.serverDatabasePostItem(config.path, config.value)
    }
  },

  /**
   * Add or update a given temp preset
   */
  async updatePreset({ commit, state }, payload: TemperaturePreset) {
    commit('setPreset', payload)
    SocketActions.serverDatabasePostItem(
      'uiSettings.dashboard.tempPresets',
      state.uiSettings.dashboard.tempPresets
    )
  },

  /**
   * Remove a temp preset
   */
  async removePreset({ commit, state }, payload: TemperaturePreset) {
    commit('setRemovePreset', payload)
    SocketActions.serverDatabasePostItem(
      'uiSettings.dashboard.tempPresets',
      state.uiSettings.dashboard.tempPresets
    )
  },

  async addDashboardSideTab(
    { commit, state },
    payload: { title: string; icon: string }
  ): Promise<string> {
    const id = uuidv4()
    const sideTabs = [
      ...state.uiSettings.dashboard.sideTabs,
      { id, title: payload.title.trim(), icon: payload.icon }
    ]

    await SocketActions.serverDatabasePostItem('uiSettings.dashboard.sideTabs', sideTabs)

    commit('setSaveByPath', {
      path: 'uiSettings.dashboard.sideTabs',
      value: sideTabs,
      server: true
    })

    return id
  },

  /**
   * Set or update the color override for a temperature item
   */
  async updateSensorColor({ commit }, payload: { key: string; color: string }) {
    commit('setSensorColor', payload)
    SocketActions.serverDatabasePostItem(
      dbKey`uiSettings.dashboard.sensorColors.${payload.key}`,
      payload.color
    )
  },

  /**
   * Remove the color override for a temperature item
   */
  async removeSensorColor({ commit, state }, payload: { key: string }) {
    // Guard: delete_item errors on a key Moonraker never stored, so only fire the
    // network delete when an override actually existed.
    const existed = payload.key in state.uiSettings.dashboard.sensorColors
    commit('setRemoveSensorColor', payload)
    if (existed) {
      SocketActions.serverDatabaseDeleteItem(
        dbKey`uiSettings.dashboard.sensorColors.${payload.key}`
      )
    }
  },

  async updateFileSystemActiveFilters(
    { commit, state },
    payload: { root: string; value: FileFilterType[] }
  ) {
    commit('setFileSystemActiveFilters', payload)
    SocketActions.serverDatabasePostItem(
      dbKey`uiSettings.fileSystem.activeFilters.${payload.root}`,
      state.uiSettings.fileSystem.activeFilters[payload.root]
    )
  },

  async updateFileSystemSortBy({ commit, state }, payload: { root: string; value: string | null }) {
    commit('setFileSystemSortBy', payload)
    SocketActions.serverDatabasePostItem(
      dbKey`uiSettings.fileSystem.sortBy.${payload.root}`,
      state.uiSettings.fileSystem.sortBy[payload.root]
    )
  },

  async updateFileSystemSortDesc(
    { commit, state },
    payload: { root: string; value: boolean | null }
  ) {
    commit('setFileSystemSortDesc', payload)
    SocketActions.serverDatabasePostItem(
      dbKey`uiSettings.fileSystem.sortDesc.${payload.root}`,
      state.uiSettings.fileSystem.sortDesc[payload.root]
    )
  },

  /**
   * Toggle a tables header state based on its name and key.
   */
  async updateHeader({ commit, state }, payload: { name: string; header: ConfiguredTableHeader }) {
    commit('setUpdateHeader', payload)

    if (state.uiSettings.tableHeaders[payload.name]) {
      SocketActions.serverDatabasePostItem(
        dbKey`uiSettings.tableHeaders.${payload.name}`,
        state.uiSettings.tableHeaders[payload.name]
      )
    }
  },

  async updateHeaders(
    { commit, state },
    payload: { name: string; headers: ConfiguredTableHeader[] }
  ) {
    commit('setUpdateHeaders', payload)

    if (state.uiSettings.tableHeaders[payload.name]) {
      SocketActions.serverDatabasePostItem(
        dbKey`uiSettings.tableHeaders.${payload.name}`,
        state.uiSettings.tableHeaders[payload.name]
      )
    }
  },

  async updateThumbnailSizes({ commit, state }, payload: { name: string; size: number }) {
    commit('setUpdateThumbnailSizes', payload)

    if (state.uiSettings.thumbnailSizes[payload.name]) {
      SocketActions.serverDatabasePostItem(
        dbKey`uiSettings.thumbnailSizes.${payload.name}`,
        state.uiSettings.thumbnailSizes[payload.name]
      )
    }
  },

  async updateTheme({ state, dispatch }, payload: Partial<ThemeConfig>) {
    const updatedTheme: ThemeConfig = {
      ...state.uiSettings.theme,
      ...payload
    }

    dispatch('onThemeChange', updatedTheme)

    dispatch('saveByPath', {
      path: 'uiSettings.theme',
      value: updatedTheme,
      server: true
    })
  }
} satisfies ActionTree<ConfigState, RootState>
