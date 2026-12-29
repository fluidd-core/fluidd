---
title: Cameras
description: >-
  Set up camera streams in Fluidd — MJPEG, HLS, WebRTC (camera-streamer, go2rtc,
  MediaMTX), HTML video, raw H.264 and HTTP pages — and pick the right type.
icon: lucide/camera
---

# Cameras

Fluidd offers robust support for displaying camera streams, providing users
with real-time monitoring capabilities for their 3D printing projects.

The current supported types are:

| Type                          | Description                                                                                                                                                                               |
|-------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **MJPEG Stream**              | Traditional mjpegstream/ustreamer service. Pushes images at the configured resolution and FPS. Requires substantial bandwidth. Not for [Safari, iPhone or iPad](#safari-iphone-and-ipad). |
| **MJPEG Adaptive**            | Pulls images from the mjpegstream/ustreamer snapshot URL at a target FPS. More reliable on unstable connections.                                                                          |
| **UV4L-MJPEG Stream**         | Similar to MJPEG Stream but with lower browser impact — no worker thread, no FPS indication. Not for [Safari, iPhone or iPad](#safari-iphone-and-ipad).                                   |
| **HLS Stream**                | Loads an HLS video stream via [HLS.js](https://hlsjs.video-dev.org/). Requires a modern browser with MediaSource Extensions.                                                              |
| **WebRTC (camera-streamer)**  | Highly bandwidth-efficient stream. Currently only available on Raspberry devices.                                                                                                         |
| **WebRTC (go2rtc)**           | Loads a WebRTC stream from go2rtc.                                                                                                                                                        |
| **WebRTC (MediaMTX)**         | Loads a WebRTC stream from MediaMTX.                                                                                                                                                      |
| **HTML Video**                | Plays the URL in a native HTML5 `<video>` tag. Use only if your URL supports native HTML5 video.                                                                                          |
| **Raw H.264 Stream (jMuxer)** | Plays a raw H.264 stream sent over a WebSocket, via [jMuxer](https://github.com/samirkumardas/jmuxer).                                                                                    |
| **HTTP Page**                 | Loads a website in place of the camera feed. Use for embedding video feeds not supported by the other methods.                                                                            |

## Choosing a camera type

Not sure which type to use? Here's a quick guide:

- **MJPEG Stream** — the simplest and most widely compatible option. Works
  with virtually any streamer. Uses more bandwidth than WebRTC, so it may
  struggle on slow Wi-Fi connections. Does not work reliably in Safari or
  on iPhone or iPad — see [Safari, iPhone and iPad](#safari-iphone-and-ipad).
- **MJPEG Adaptive** — same source as MJPEG Stream but pulls snapshots at a
  target frame rate instead of a continuous stream. Better for unstable or
  low-bandwidth connections. The recommended MJPEG type for Safari, iPhone
  and iPad.
- **WebRTC (camera-streamer)** — the most bandwidth-efficient option.
  Leverages hardware video encoding on Raspberry Pi devices. Best choice if
  you are running on a Pi and your streamer supports it.
- **WebRTC (go2rtc)** — low-bandwidth WebRTC streaming that works on any
  hardware, not just Raspberry Pi. A good alternative when camera-streamer
  is not available.
- **WebRTC (MediaMTX)** — similar to go2rtc. Useful if you already run
  [MediaMTX](https://github.com/bluenviron/mediamtx) for other purposes. If
  MediaMTX requires authentication, put the credentials in the stream URL
  (`http://user:pass@host:8889/cam/`) or pass a token as a query parameter
  (`http://host:8889/cam/?jwt=...`).
- **HLS Stream** — delivers high-resolution video with moderate latency.
  Suitable for high-quality monitoring where a few seconds of delay is
  acceptable.
- **Raw H.264 Stream (jMuxer)** — for devices that send raw H.264 frames
  over a WebSocket instead of a standard stream. `http://` and `https://`
  stream URLs are switched to `ws://` and `wss://` automatically.
- **HTML Video / HTTP Page** — use these only for devices that provide their
  own video feed URL or web interface.

## Camera settings

Visit the UI Settings page to define and configure your cameras. Each camera
can be configured individually with:

- **Enable** — disabled cameras are hidden from the dashboard.
- **Stream and snapshot URLs** — either full URLs or paths relative to the
  host serving Fluidd (for example `/webcam/?action=stream`).
- **Rotation and flip** — rotate or mirror the video feed to match your
  camera's physical orientation.
- **FPS target** — the frame rate to aim for, shown for **MJPEG Adaptive**
  and **Raw H.264 Stream (jMuxer)**. MJPEG Adaptive also has a separate,
  usually lower, target for when the browser window is not in focus.
- **Hide FPS counter** — hide the frame rate shown over the video. Not
  available for **UV4L-MJPEG Stream** and **HTTP Page**, which never show it.
- **Aspect ratio** — shown for **HTTP Page** only, as a web page has no size
  of its own. Use `width:height` or `width/height`, for example `16:9`.

Cameras defined in a `[webcam]` section of your Moonraker configuration are
marked as managed by Moonraker, and cannot be removed from Fluidd.

The **Fullscreen action** setting, shared by all cameras, controls the icon in
the top-right corner of each camera:

- **Embed** — opens the camera in Fluidd's fullscreen camera page.
- **Raw stream** — opens the stream URL directly in a new browser tab, for
  camera types that have one. Other types still use **Embed**.

![Camera settings panel with stream URL, rotation, and aspect ratio options](/assets/images/camera_settings.png)

## Camera streamers

You will need a camera streaming service running alongside Klipper to serve
the video feed. Fluidd does not capture video itself — it only displays
streams provided by external services.

### Crowsnest

[Crowsnest](https://crowsnest.mainsail.xyz/) is the recommended camera
streamer for Klipper setups. It supports a wide range of USB and CSI cameras
and integrates with Fluidd out of the box. See the
[Crowsnest documentation](https://crowsnest.mainsail.xyz/) for installation
and configuration.

### Alternatives

- [**go2rtc**](https://github.com/AlexxIT/go2rtc) — lightweight WebRTC
  server supporting many camera sources. Works on any hardware.
- [**MediaMTX**](https://github.com/bluenviron/mediamtx) — real-time media
  server supporting RTSP, RTMP, HLS, WebRTC, and more.
- [**camera-streamer**](https://github.com/ayufan/camera-streamer) —
  optimized for Raspberry Pi hardware video encoding.

Refer to each project's documentation for setup instructions.

## Troubleshooting

### Camera feed not loading

- Verify your camera streamer is running. Try opening the stream URL directly
  in a browser tab — if the page does not load, the streamer is not
  reachable.
- Check that the URL in Fluidd's camera settings matches the streamer's
  configured address and port.
- If using MJPEG with Crowsnest, confirm Crowsnest is active by checking the
  service status on the [System page](system-and-notifications.md).

### Password-protected cameras

If your camera is password-protected, and its type is **MJPEG Stream**,
**WebRTC (camera-streamer)** or **WebRTC (MediaMTX)**,
put the credentials in the stream URL (`https://user:pass@host/stream`).

If the camera is on a different scheme, host or port than Fluidd, its server
must also send CORS headers: allow Fluidd's origin and the `Authorization`
header, and answer `OPTIONS` requests without asking for credentials. If you
cannot change the server, try **UV4L-MJPEG Stream**, which does not need CORS.

### Camera feed drops or freezes

Fluidd reconnects a camera that fails or drops, trying again every 2 seconds
until the stream comes back, so a streamer restart needs no page reload. It
also stops the stream while the browser tab is hidden, and starts it again
when you return.

- **MJPEG Stream** also restarts the stream when no frame arrives for 10
  seconds.
- **UV4L-MJPEG Stream** reconnects after an error, but a stream that freezes
  without one is not detected. Use **MJPEG Stream** if this happens.
- **HTTP Page** is not reconnected, as Fluidd cannot see errors inside the
  embedded page.

If the camera keeps showing an error, check the streamer as described in
[Camera feed not loading](#camera-feed-not-loading).

### Camera shows "unsupported"

The browser lacks something the camera type needs, so Fluidd does not try to
connect:

- **WebRTC** types need WebRTC, which some embedded browsers (such as the one
  in some slicers on Linux) do not provide. Use an MJPEG type instead.
- **HLS Stream** and **Raw H.264 Stream (jMuxer)** need Media Source
  Extensions (HLS also plays where the browser supports HLS natively).
- **MJPEG Stream** does not work in Safari or on iPhone or iPad — see
  [Safari, iPhone and iPad](#safari-iphone-and-ipad).
- The browser's own camera, used by the Spoolman QR code scanner, is only
  available when Fluidd is opened over HTTPS or from `localhost`.

### Safari, iPhone and iPad

Safari, and every browser on iPhone and iPad (all of which use Apple's WebKit
engine), have long-standing bugs with continuous MJPEG streams:

- **MJPEG Stream** does not load — WebKit cancels the stream as it is
  fetched (`Load failed`), so Fluidd doesn't try it and shows the camera as
  unsupported.
- **UV4L-MJPEG Stream** plays, but WebKit keeps the connection open after the
  camera is closed. Each time a camera is shown again another connection is
  left open, until new camera streams — and other requests to the printer —
  stall.

Use **MJPEG Adaptive** instead: it works with the same streamer, through its
snapshot URL, and does not suffer from either problem. For lower latency, use
a WebRTC type if your streamer supports it.

### High latency or choppy stream

- Switch to a WebRTC type (go2rtc or camera-streamer) for the lowest
  latency — MJPEG streams can be significantly slower, especially over Wi-Fi.
- Reduce stream resolution or frame rate in your streamer configuration.
- If on Wi-Fi, try a wired Ethernet connection — MJPEG streams can saturate
  a wireless link at higher resolutions.

### Feed shows but rotation is wrong

Open Settings — Cameras, select your camera, and adjust the **Rotation** and
**Flip** options to match your camera's physical orientation.
