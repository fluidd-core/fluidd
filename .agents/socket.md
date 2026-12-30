# Socket connection & authentication

Read before touching `src/plugins/socketClient.ts`, `src/store/socket/`, `src/store/auth/`, `App.vue`'s connection/login rendering, `SocketDisconnected` or `SocketStalledSnackbar`.

## Reconnect & liveness

- Auto-reconnect retries forever, staying in `connecting`: exponential backoff from 1s, ±20%
  jitter, capped at 15s (LAN-local, so retries are cheap), reset on open. `disconnected` is
  reached only for an empty URL, an `appInit` failure or a required auth proxy login (below)
- A retry due while the tab is hidden or the browser is offline is **held**
  (`socket.retry = { held: true }`) and resumes on `visibilitychange` / `online`. A pending retry
  fires immediately on `online`, on becoming visible, or from `retryNow()` (the Retry now button)
- `socket.retry = { at }` is set only for waits ≥ 5s (`RETRY_SHOW_AFTER`), so quick retries don't
  flicker the countdown and button
- Liveness is **one timer at a time**, re-armed by any inbound frame (errors count): 10s silence →
  `server.info` ping (unauthenticated sockets get no notifications), 10s more → replace the socket.
  The stages are chained, not parallel, so after sleep the ping still gets its 10s. The timer is
  armed on `onopen`, and also bounds a socket stuck in `CONNECTING`
- `socket.stalled` is true while the ping is outstanding, and cleared by `clearSilenceTimer` (any
  frame, `handleClose`, `close`). `SocketStalledSnackbar` shows it over the main app only
- Every socket handler ignores events from a socket that is no longer `this.connection`
- **Auth proxies** (Authelia, Cloudflare Access, …): the first socket per outage to close while
  still `connecting` (never opened) triggers `checkAuthProxy`, which probes
  `/access/info` (Moonraker never requires a login for it, but `allowed_hosts` can reject it with a
  403, recognized by its JSON error body in `isMoonrakerErrorResponse`) with
  `credentials: 'include'` and
  `redirect: 'manual'` (Moonraker never allows credentialed CORS, so cross-origin only a proxy that
  does can answer). When that request fails, a second one without credentials only looks for the
  `allowed_hosts` 403. An inconclusive probe (network or CORS error) runs again on the next such
  close, as does one that found that 403: it sets `socket.hostNotAllowed` (cleared by the next probe
  or on entering `identifying`), which `SocketDisconnected` shows while the retries go on.
  A running one is aborted on `onopen`, `close()` or a newer check, but not by `retryNow()`. A
  redirect/401/403 reloads the page once (a sessionStorage flag, cleared on
  `onopen`, stops loops; skipped while `files.uploads` is non-empty), then goes
  `disconnected` with `socket.authProxyLoginRequired` set (cleared on entering `connecting`), which
  `SocketDisconnected` shows. The SW's navigation route tries the network first (2.5s,
  `src/sw.ts`) and passes through only redirects and 401/403, so the proxy sees each page load
- An open socket outlives the proxy session, so HTTP fails first: `FilesMixin`'s axios
  uploads/downloads emit `checkAuthProxyLogin` on the `EventBus` on failure; `App.vue` probes via
  `$socket.isAuthProxyLoginRequired()` and offers a reload through `$confirm` (never reloads
  unasked: it could lose unsaved editor changes)

## State machine & auth

- No route-level auth guard. `App.vue` renders the main app when `ready`, the Login overlay when
  `authenticating`, else `SocketDisconnected`
- States: `initializing → {connecting | disconnected} → identifying → {ready | authenticating}`.
  Every transition goes through `socket/onSetStatus`, which validates it against
  `VALID_TRANSITIONS` and runs the destination's side-effects. Entering `connecting` clears
  `connectionId` / `acceptingNotifications`; `ready → connecting` also resets live-data modules
  (`charts/resetChartStore`, `MODULES_TO_RESET_ON_DROP`). An instance switch re-runs `appInit`,
  whose root `reset` sets `initializing` directly, bypassing the machine
- `runIdentify` sends `server.connection.identify` with the stored token (anonymous when no token
  is usable), then awaits the bootstrap — Fluidd's DB namespaces, `server.info`, `server.config`,
  `machine.proc_stats`, `machine.system_info`, `server.files.list('config')` — before `ready`.
  Only a failed `identify` → `authenticating`, except "method not found" (very old Moonraker),
  which warns and continues. The five requests after the DB load may fail and `ready` is still
  reached, but a rejected DB root `dispatch` (e.g. the legacy cameras migration) leaves the status
  stuck at `identifying`
- `identify` is one-shot per socket: re-login on the same socket (`connectionId` set) runs only the
  bootstrap. `auth/login` stores tokens then transitions to `identifying`; `auth/logout` and
  `notifyUserLoggedOut` transition to `authenticating`, keeping the socket open
- `getAccessToken`: valid access token → use it; expired + valid refresh → `access.refresh_jwt`;
  refresh rejected as unauthorized (`isMoonrakerUnauthorizedError`) → clear both tokens and
  identify anonymously; any other refresh failure → keep tokens, return `null`, retry next cycle
- `identify` rejected with a client error while sending a token (e.g. 400 `Invalid key ID`) → clear
  both tokens and identify again anonymously on the same socket. Moonraker validates the token even
  for a trusted client, so the rejection alone does not mean a login is required
