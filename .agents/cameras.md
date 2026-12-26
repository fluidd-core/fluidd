# Cameras

Read before touching `src/components/widgets/camera/`, `src/mixins/camera.ts`,
`src/components/settings/cameras/`, or `Moonraker.Webcam.Service`.

- A service value maps to its component by name: `CameraItem` builds
  `` `${startCase(service).replace(/ /g, '')}Camera` `` and looks it up in `CameraComponents`
  (`src/dynamicImports.ts`, a glob of `services/*Camera.vue`), so `webrtc-go2rtc` must live in
  `WebrtcGo2RtcCamera.vue`. Each one is its own lazy chunk; an unmatched service renders
  "Camera service not supported!"
- Service values are shared with Mainsail and Moonraker's `[webcam]` docs: match their spelling,
  never invent a Fluidd-only alias for an existing type (Mainsail's `ipstream` → `html-video`
  rename left each frontend unable to show the other's cameras). `device` (the browser's own
  camera) is the exception: internal, used by the Spoolman QR scanner, not offered in the dialog
- A new service touches `Moonraker.Webcam.Service`, the type list in `CameraConfigDialog` (plus
  any per-service fields, such as `target_fps`), an `app.setting.camera_type_options.*` label in
  `en.yaml`, and the table in `docs/docs/features/cameras.md`
- `CameraMixin` owns playback: `startPlayback` creates `playbackAbortController`, `stopPlayback`
  aborts it and sets the `disconnected` status. It calls them on mount, on `visibilitychange`
  (stopped while the tab is hidden), on destroy, and on a `camera` prop change as **stop then
  start in the same tick**. Collapsing the dashboard card destroys the items; there is no
  off-screen pausing
- Services extend `CameraMixin` and implement its hooks, never overriding `startPlayback` /
  `stopPlayback` (call those two to restart playback, as `DeviceCamera` does):
  - `loadStream(signal)`: open the stream; `signal` aborts when the playback stops. `onError` also
    schedules it as the retry
  - `closeStream()`: close connections, workers and players; called on stop and by `onError`
  - `clearStreamingElement()`: clear the element's `src` / `srcObject`; called on stop only, after
    `closeStream`
- On a failure call the mixin's `onError()`: `error` status, `closeStream`, then a `loadStream`
  retry. `WebrtcMediamtxCamera` overrides it to also DELETE the session, and retries `connect`, as
  its `loadStream` only sets up the URLs and auth before calling that
- A synchronous throw from `loadStream` (e.g. an invalid URL) sets the `error` status with no
  retry; an `async` one must catch its own errors
- A service the browser cannot play overrides `isPlaybackSupported` (default `true`), e.g.
  `typeof RTCPeerConnection !== 'undefined'`, or `!this.isWebKitBrowser` (`BrowserMixin`) for
  MJPEG Stream. When it is `false` the mixin never calls the hooks, runs no animation-frame loop
  (no `cameraStyle`, no `frame` events) and the status is `unsupported`: keep it a cheap, constant
  browser check, not a probe of the stream
- Report state through the mixin, not local fields: `updateStatus`, `updateRawCameraUrl` (only
  services that set it get the "Raw stream" fullscreen action; others fall back to the embedded
  page — set it only to a URL a browser tab can open, never a `ws(s):` one),
  `updateFramesPerSecond`. The `ref="streamingElement"` element gets `cameraStyle`
  (rotation/flip), and is emitted as `frame` every animation frame for the QR scanner unless
  `autoRaiseFrameEvent` is overridden to `false`
- `<video>` services get their frame rate from the mixin, which counts decoded frames while the
  status is `connected`: they must not call `updateFramesPerSecond` themselves. Only services
  using another element (the MJPEG `<img>` ones) report their own
- Stop/restart safety — work from a stopped playback must never touch the one replacing it:
  - Detach socket handlers (`onopen`/`onmessage`/`onclose`) before `close()`: the `close` event
    is dispatched later, and an unclean one would report an error or schedule a reconnect
  - In `catch` blocks and after an `await`, check the `signal` **passed to `loadStream`**, not
    `this.playbackAbortController` — by then it may belong to the new playback
  - After an `await` on an `RTCPeerConnection`, compare against a local `pc` before using
    `this.pc`; a stop closes the connection and rejects pending calls on it
  - Set an unchanging stream URL on the element itself, not through a `:src` binding: on a
    restart Vue sees the same value and leaves the `src` that `clearStreamingElement` emptied.
    A binding only works when the URL changes every time (`cacheBust`)
  - Release resources that resolve after a stop (e.g. `getUserMedia` streams) instead of
    attaching them
  - To retry with something other than `loadStream`, call the mixin's `scheduleReconnect(reload)`
    instead of `onError`: it waits 2 s, skips the retry if the playback stops meanwhile, passes
    `reload` the playback's signal, and a newer call replaces a pending retry
  - Element `error` handlers return early on the mixin's `isStreamingElementCleared()`:
    stopping clears `src`, which fires `error` of its own. It only matches an empty `src`: a
    missing one is normal on iPhones, where hls.js and jMuxer play from a `<source>` child
- Relative stream URLs resolve against the page origin via `buildAbsoluteUrl`. WebSocket-based
  services convert `http(s):` to `ws(s):` themselves. It only allows `http(s):` and `ws(s):`, as a
  `javascript:` URL would run in Fluidd's origin
- `fetch` throws on a URL with `user:pass@` credentials. Services using it (MJPEG Stream,
  camera-streamer, MediaMTX) send `getUrlBasicAuthorization(url)` (`src/util/url-basic-auth.ts`) as
  the `Authorization` header and clear them from the URL. Cross-origin, that header needs a CORS
  preflight. MediaMTX also keeps the stream URL's query (e.g. `?jwt=`) on every WHEP request
- `jmuxer`'s bundle imports Node's `stream`, which the build resolves to an empty stub
  (`vite.config.jmuxer-stream.ts`); it is only used by `createStream()`, which must
  not be called
