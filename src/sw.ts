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

// Before the precache route, which would answer from the cache
registerRoute(
  new NavigationRoute(
    async options => {
      let timeout: number | undefined

      // No fetch options: any would turn the navigate request into a same-origin one
      const network = fetch(options.request)

      const response = await Promise.race([
        network,
        new Promise<undefined>(resolve => {
          timeout = setTimeout(resolve, NAVIGATION_TIMEOUT)
        })
      ]).catch(() => undefined)

      clearTimeout(timeout)

      if (
        response &&
        (response.type === 'opaqueredirect' || response.status === 401 || response.status === 403)
      ) {
        return response
      }

      network.then(late => late.body?.cancel()).catch(() => {})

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
