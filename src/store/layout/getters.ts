import { cloneDeep } from 'lodash-es'
import type { GetterTree } from 'vuex'
import vuetify from '@/plugins/vuetify'
import type { AppUser } from '../auth/types'
import type { RootState } from '../types'
import type { LayoutState, LayoutContainer, LayoutConfig } from './types'

export const getters = {
  /**
   * Return the state / config of a layout item given its page and id.
   */
  getLayoutConfigById:
    state =>
    (name: string, id: string): LayoutConfig | undefined => {
      let config
      for (const key in state.layouts[name]) {
        if (config) break
        const layout = state.layouts[name][key]
        config = layout.find(o => o.id === id)
      }
      return config
    },

  /**
   * Return a layout (all containers) given a layout name.
   */
  getLayout:
    state =>
    (name: string): LayoutContainer | undefined => {
      if (state.layouts[name]) {
        return cloneDeep(state.layouts[name])
        // return { ...state.layouts[name] }
      } else if (name.startsWith('dashboard')) {
        return cloneDeep(state.layouts.dashboard)
      }
    },

  isEnabledInLayout:
    (state, getters) =>
    (name: string, id: string): boolean => {
      const layout: LayoutContainer | undefined = getters.getLayout(name)
      const configs = layout ? Object.values(layout).flat() : []

      return configs.find(configs => configs.id === id)?.enabled ?? false
    },

  isEnabledInCurrentLayout:
    (state, getters) =>
    (id: string): boolean => {
      const layout: string = getters.getSpecificLayoutName

      return getters.isEnabledInLayout(layout, id)
    },

  /**
   * Return a layout's container given a layout name and container name.
   */
  getContainer:
    state =>
    (name: string, container: string): LayoutConfig[] | undefined => {
      if (state.layouts[name][container]) {
        return [...state.layouts[name][container]]
      }
    },

  /**
   * Return a specific layout config given the layout and id.
   */
  getConfig:
    (state, getters) =>
    (name: string, id: string): LayoutConfig | undefined => {
      const containers: LayoutContainer = getters.getLayout(name)

      if (containers) {
        for (const l in containers) {
          const config = containers[l].find(layout => layout.id === id)
          if (config) return { ...config }
        }
      }
    },

  getSpecificLayoutName: (state, getters, rootState): string => {
    const user: AppUser | null = rootState.auth.currentUser
    const tabId = rootState.config.dashboardSideTabId

    if (!user) return tabId ? `dashboard-tab-${tabId}` : 'dashboard'

    const size = vuetify.framework.breakpoint.name

    // encode . and % to avoid issues with Moonraker DB keys (dots are JSON path separators)
    const username = user.username.replace(
      /[%.]/g,
      m => `%${m.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`
    )

    const tabSegment = tabId ? `tab-${tabId}-` : ''

    return `dashboard-${tabSegment}${size}-${username}`
  }
} satisfies GetterTree<LayoutState, RootState>
