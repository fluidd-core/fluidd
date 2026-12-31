import Vue from 'vue'
import VueRouter, { type RouteConfig } from 'vue-router'
import store from '@/store'

Vue.use(VueRouter)

const defaultRouteConfig: Partial<RouteConfig> = {
  meta: {
    fileDropRoot: 'gcodes'
  }
}

const routes: Array<RouteConfig> = [
  {
    path: '/',
    name: 'home',
    component: () => import('@/views/Dashboard.vue'),
    ...defaultRouteConfig,
    meta: {
      ...defaultRouteConfig.meta,
      dashboard: true
    }
  },
  {
    path: '/tab/:sideTabId',
    name: 'dashboard_tab',
    component: () => import('@/views/Dashboard.vue'),
    ...defaultRouteConfig,
    meta: {
      ...defaultRouteConfig.meta,
      dashboard: true
    }
  },
  {
    path: '/console',
    name: 'console',
    component: () => import('@/views/Console.vue'),
    ...defaultRouteConfig
  },
  {
    path: '/jobs',
    name: 'jobs',
    component: () => import('@/views/Jobs.vue'),
    ...defaultRouteConfig
  },
  {
    path: '/tune',
    name: 'tune',
    component: () => import('@/views/Tune.vue'),
    ...defaultRouteConfig
  },
  {
    path: '/diagnostics',
    name: 'diagnostics',
    component: () => import('@/views/Diagnostics.vue'),
    ...defaultRouteConfig,
    meta: {
      ...defaultRouteConfig.meta,
      dashboard: true
    }
  },
  {
    path: '/timelapse',
    name: 'timelapse',
    component: () => import('@/views/Timelapse.vue'),
    ...defaultRouteConfig,
    meta: {
      fileDropRoot: 'timelapse'
    }
  },
  {
    path: '/history',
    name: 'history',
    component: () => import('@/views/History.vue'),
    ...defaultRouteConfig
  },
  {
    path: '/system',
    name: 'system',
    component: () => import('@/views/System.vue'),
    ...defaultRouteConfig
  },
  {
    path: '/configure',
    name: 'configure',
    component: () => import('@/views/Configure.vue'),
    ...defaultRouteConfig,
    meta: {}
  },
  {
    path: '/settings',
    name: 'settings',
    ...defaultRouteConfig,
    meta: {
      hasSubNavigation: true
    },
    components: {
      default: () => import('@/views/Settings.vue'),
      navigation: () => import('@/components/layout/AppSettingsNav.vue')
    },
    children: [
      {
        path: 'macros/:categoryId',
        name: 'macro_category_settings',
        meta: {
          hasSubNavigation: true
        },
        components: {
          default: () => import('@/components/settings/macros/MacroCategorySettings.vue'),
          navigation: () => import('@/components/layout/AppSettingsNav.vue')
        }
      }
    ]
  },
  {
    path: '/camera/:cameraId',
    name: 'camera',
    component: () => import('@/views/FullscreenCamera.vue'),
    ...defaultRouteConfig
  },
  {
    path: '/preview',
    name: 'gcode_preview',
    component: () => import('@/views/GcodePreview.vue'),
    ...defaultRouteConfig
  },
  ...(import.meta.env.DEV
    ? [
        {
          path: '/playground',
          name: 'playground',
          component: () => import('@/views/Playground.vue')
        }
      ]
    : []),
  {
    path: '*',
    name: 'not_found',
    component: () => import('@/views/NotFound.vue')
  }
]

const router = new VueRouter({
  base: import.meta.env.BASE_URL,
  routes,
  scrollBehavior: (to, from, savedPosition) => {
    if (savedPosition) return savedPosition
    if (to.hash) {
      return {
        selector: to.hash,
        offset: { x: 0, y: 60 },
        behavior: 'smooth'
      }
    }
    return { x: 0, y: 0 }
  }
})

router.beforeEach((to, from, next) => {
  store.typedCommit('config/setContainerColumnCount', 2)
  store.typedCommit('config/setLayoutMode', false)

  if (to.name === 'dashboard_tab') {
    const sideTabId = typeof to.params.sideTabId === 'string' ? to.params.sideTabId : ''
    const sideTabs = store.state.config.uiSettings.dashboard.sideTabs ?? []
    const isSocketReady = store.state.socket.status === 'ready'

    if (isSocketReady && !sideTabs.some(tab => tab.id === sideTabId)) {
      next({ name: 'home' })
      return
    }

    store.typedCommit('config/setDashboardSideTabId', sideTabId || null)
  } else if (to.name === 'home') {
    store.typedCommit('config/setDashboardSideTabId', null)
  }

  // /login no longer exists as a route — login is rendered as an overlay by
  // App.vue when socket.status === 'authenticating'. On a deep link to /login
  // (fresh navigation), redirect to home; on in-app navigation, block silently.
  if (to.path === '/login') {
    next(from === VueRouter.START_LOCATION ? { name: 'home' } : false)
  } else {
    next()
  }
})

store.watch(
  state => ({
    status: state.socket.status,
    sideTabs: state.config.uiSettings.dashboard.sideTabs,
    activeId: state.config.dashboardSideTabId
  }),
  ({ status, sideTabs, activeId }) => {
    if (router.currentRoute.name !== 'dashboard_tab') return

    const sideTabId =
      typeof router.currentRoute.params.sideTabId === 'string'
        ? router.currentRoute.params.sideTabId
        : ''
    const exists = sideTabId !== '' && (sideTabs ?? []).some(tab => tab.id === sideTabId)

    if (exists) {
      if (activeId !== sideTabId) {
        store.typedCommit('config/setDashboardSideTabId', sideTabId)
      }
    } else if (status === 'ready') {
      if (activeId !== null) {
        store.typedCommit('config/setDashboardSideTabId', null)
      }
      router.replace({ name: 'home' }).catch(() => {})
    }
  }
)

declare module 'vue-router' {
  interface RouteMeta {
    hasSubNavigation?: boolean
    fileDropRoot?: string
  }
}

export default router
