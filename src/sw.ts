/// <reference lib="WebWorker" />

import { escapeRegExp } from 'lodash-es'
import {
  addRoute,
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precache
} from 'workbox-precaching'
import { warmStrategyCache } from 'workbox-recipes'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { StaleWhileRevalidate } from 'workbox-strategies'

declare let self: ServiceWorkerGlobalScope

const NAVIGATION_TIMEOUT = 2500

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

precache(self.__WB_MANIFEST)

const appShellHandler = createHandlerBoundToURL('index.html')

// Fluidd uses hash routing, so its only navigation URLs are the base path and index.html;
// anything else (Moonraker, webcams, Spoolman, auth proxies, ...) must reach the server
const basePathname = escapeRegExp(new URL('./', self.location.href).pathname)

// Network first so an auth proxy's redirect, 401 or 403 reaches the browser; anything else gets
// the app shell. Registered before the precache route, which would answer from the cache
registerRoute(
  new NavigationRoute(
    async options => {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), NAVIGATION_TIMEOUT)

      const response = await fetch(options.request, {
        cache: 'no-cache',
        signal: controller.signal
      }).catch(() => undefined)

      clearTimeout(timeout)

      if (
        response &&
        (response.type === 'opaqueredirect' || response.status === 401 || response.status === 403)
      ) {
        return response
      }

      response?.body?.cancel().catch(() => {})

      return appShellHandler(options)
    },
    {
      allowlist: [new RegExp(`^${basePathname}(index\\.html)?(\\?|$)`)]
    }
  )
)

addRoute()

cleanupOutdatedCaches()

const configPathname = new URL('config.json', self.location.href).pathname

const configStrategy = new StaleWhileRevalidate({
  cacheName: 'config',
  fetchOptions: {
    cache: 'no-cache'
  },
  plugins: [
    {
      // never cache an auth proxy's login page (redirected or served inline) as config.json
      cacheWillUpdate: async ({ response }) =>
        response.ok &&
        !response.redirected &&
        response.headers.get('content-type')?.includes('application/json')
          ? response
          : null
    }
  ]
})

warmStrategyCache({
  urls: [configPathname],
  strategy: configStrategy
})

registerRoute(configPathname, configStrategy, 'GET')
