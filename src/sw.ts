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

// Fluidd uses hash routing, so its only navigation URLs are the base path and index.html (query
// string included); anything else (Moonraker, webcams, Spoolman, auth proxies, ...) must reach the
// server
const basePathname = escapeRegExp(new URL('./', self.location.href).pathname)

// Network first, so an auth proxy (Authelia, Authentik, Cloudflare Access, ...) sees every page
// load: its redirect, 401 or 403 is returned as it is, so the browser shows its login. Anything
// else (the page itself, an error, no answer within the timeout, offline) gets the app shell, so
// the app always matches the precached build.
// Registered before the precache route, which would otherwise answer these from the cache first
registerRoute(
  new NavigationRoute(
    async options => {
      const response = await fetch(options.request, {
        signal: AbortSignal.timeout(NAVIGATION_TIMEOUT)
      }).catch(() => undefined)

      if (
        response &&
        (response.type === 'opaqueredirect' || response.status === 401 || response.status === 403)
      ) {
        return response
      }

      // Stop the unused download; not every browser does when the signal aborts mid-body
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
