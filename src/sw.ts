/// <reference lib="WebWorker" />

import { escapeRegExp } from 'lodash-es'
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute
} from 'workbox-precaching'
import { warmStrategyCache } from 'workbox-recipes'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { StaleWhileRevalidate } from 'workbox-strategies'

declare let self: ServiceWorkerGlobalScope

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

precacheAndRoute(self.__WB_MANIFEST)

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

// Fluidd uses hash routing, so its only navigation URLs are the base path and index.html;
// anything else (Moonraker, webcams, Spoolman, auth proxies, ...) must reach the server
const basePathname = escapeRegExp(new URL('./', self.location.href).pathname)

registerRoute(
  new NavigationRoute(createHandlerBoundToURL('index.html'), {
    allowlist: [new RegExp(`^${basePathname}(index\\.html)?(\\?|$)`)]
  })
)
