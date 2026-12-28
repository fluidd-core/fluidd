---
title: Authorization
description: >-
  Secure Fluidd with Moonraker authorization (API keys, users, forced logins,
  trusted clients, LDAP) or an authentication proxy such as Authelia.
icon: lucide/shield-check
---

# Authorization

Fluidd supports JWT authorization through Moonraker's authentication endpoints.

## API Keys

Moonraker stores its API key in its internal database. To retrieve it:

- In Fluidd, go to **Settings → Authentication** and click **Api Key** to copy the
  key or scan it as a QR code
- From a trusted client, navigate to `http://{moonraker-host}/access/api_key`
- Or run `~/moonraker/scripts/fetch-apikey.sh` on the host machine

To replace the key, click **Refresh** in the same Fluidd dialog. The old key
stops working immediately, so update any app or slicer that uses it.

The **Api Key** button is hidden when `enable_api_key: false` is set in the
`[authorization]` section of `moonraker.conf`, as Moonraker then ignores the key.

## Setup

If authorization is not yet enabled:

1. Open Fluidd and go to **Settings → Authentication**
2. Click **Add User** and create your first user account with a username and password
3. Once a user exists, login is required when `force_logins: true` is set in
   `moonraker.conf`, or when the connecting client is not in `trusted_clients`.
   See [Understanding forced logins](#understanding-forced-logins) for details.
4. By default, trusted clients (LAN IPs) bypass the login screen while
   `force_logins` remains `false` — adjust these settings if you want local
   connections to always require logging in.

If you're locked out, see the [Lost Password](#lost-password) section.

## Understanding forced logins

The `force_logins` setting controls how Moonraker handles authentication:

| `force_logins` | Users defined? | Behavior                                            |
|----------------|----------------|-----------------------------------------------------|
| `false`        | —              | Relies on `trusted_clients` first                   |
| `true`         | No             | Falls back to `trusted_clients`                     |
| `true`         | Yes            | Ignores `trusted_clients`, requires authentication  |

A fresh installation has your client trusted by default. You can confirm this
by checking your currently authenticated user.

![Authentication settings showing a trusted user entry](/assets/images/auth_trusted.png)

## Lost Password

Lost your only password? You need to revert to a trusted setup. You can do this
by editing your `moonraker.conf` and turning `force_logins` to `false`.

## LDAP Configuration

Fluidd supports LDAP authentication through Moonraker's `[ldap]` component,
enabling centralized login with Active Directory or any LDAP-compatible server.
For the full configuration reference, see the
[Moonraker LDAP documentation](https://moonraker.readthedocs.io/en/latest/configuration/#ldap).

Two Fluidd-specific steps after configuring `[ldap]` in Moonraker:

- Remove `trusted_clients:` from `[authorization]` to require authentication
  from all clients, including local ones.
- Set `default_source: ldap` in `[authorization]` to make LDAP the default
  login interface.

!!! tip "Secrets file location"
    Store the secrets file in a separate directory from `moonraker.conf`
    (e.g. `~/klipper_secure/moonraker_secure.json`) — Moonraker enforces this
    as a security requirement.

![Login page showing multiple authentication source options](/assets/images/auth_login_multisource.png)
![Login source selector dropdown listing LDAP and local options](/assets/images/auth_login_multisource_select.png)

### Common LDAP Issues

- **"LDAP connection refused"** — verify the LDAP server address and port
  (default: 389 for LDAP, 636 for LDAPS)
- **"Invalid credentials"** — check the bind DN and password in `moonraker.conf`
- **User can log in but has no access** — ensure the user is in the correct LDAP
  group (if `group_dn` is configured)
- **SSL/TLS errors** — for LDAPS, ensure the certificate is trusted on the
  Moonraker host

## Authentication proxies

Fluidd works behind single sign-on proxies such as Authelia, Authentik,
Cloudflare Access (Zero Trust tunnels) and oauth2-proxy. The proxy guards the
whole site, and Moonraker's own authorization can stay as it is.

For this to work:

- **Serve Fluidd and Moonraker from the same origin** (same scheme, host and
  port), with Moonraker under a path such as `/websocket`, `/server`, `/access`
  and so on, as the standard nginx setup does. For a Moonraker on another
  origin, see [below](#moonraker-on-another-origin).
- **Pass WebSocket upgrades through.** The proxy must forward WebSocket
  upgrades on `/websocket` to Moonraker. For forward-auth setups (nginx
  `auth_request`, Traefik `forwardAuth`, Caddy `forward_auth`), apply the same
  rule to every location.
- **Protect the Fluidd page too**, not only Moonraker's paths. Fluidd gets you
  to the proxy's sign-in page by reloading the page, so the proxy must guard
  the page itself.
- **Don't add bypass rules** for Fluidd's files or Moonraker's paths: a bypass
  on Moonraker's paths exposes it without signing in, and stops Fluidd from
  noticing when the proxy session has expired.

Each time Fluidd is opened, its service worker asks the server for the page
first. If the proxy answers with a redirect to its sign-in page, or with a 401
or 403, that answer is shown; otherwise Fluidd starts from its cached copy, as
it also does when the server doesn't answer within a few seconds or the device
is offline.

When the proxy session expires while Fluidd is open, the connection to
Moonraker keeps working until it drops, but uploading a file or opening one in
the editor can fail. When that happens, Fluidd checks whether the proxy is
asking for a login and, if so, offers to reload the page so you can sign in
again. Proxies whose sign-in page is on the same origin as Fluidd aren't
detected this way; reload the page to sign in.

Once the connection to Moonraker drops, it can't reconnect either. Fluidd then
checks whether the proxy is asking for a login and reloads the page once, so
the proxy can show its sign-in page. If that doesn't help, or a file upload is
still in progress, Fluidd stops retrying and shows a **Sign in again** button.

### Moonraker on another origin

Fluidd can also connect to a Moonraker on another origin behind the same proxy,
such as a central Fluidd on `fluidd.example.com` with a printer on
`printer1.example.com`. On top of the above:

- Share the proxy's session cookie between them, for example by scoping it to
  the parent domain, and guard Fluidd's page with the same sign-in.
- List Fluidd's origin in Moonraker's
  [`cors_domains`](../configuration.md#cors-domains).
- Have the proxy send these headers for Moonraker's paths, including on its
  redirect or 401 when you aren't signed in. Otherwise the browser hides that
  answer, and Fluidd can't tell that you need to sign in:

    ```text
    Access-Control-Allow-Origin: https://fluidd.example.com
    Access-Control-Allow-Credentials: true
    ```

    Moonraker already sends `Access-Control-Allow-Origin`. Replace it instead of
    adding a second one, as browsers reject duplicates.

Uploading files, opening them in the editor and the G-code preview don't send
the cookie to another origin, so a proxy that guards those paths refuses them.
