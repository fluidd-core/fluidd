---
title: Updates
description: >-
  Update Klipper, Moonraker, Fluidd and your host system from Fluidd's update
  manager, or manually and with KIAUH, and recover from failed updates.
icon: lucide/refresh-cw
---

# Updates

Fluidd allows you to update all of its components, including the host system in an automated way.
It will notify you of available updates — and provide buttons to upgrade each individual component.

## Supported Versions

Fluidd supports these versions or newer:

| Component                                      | Minimum version | First release that includes it |
|------------------------------------------------|-----------------|--------------------------------|
| [Klipper](https://www.klipper3d.org/)          | `v0.12.0-387`   | `v0.13.0`                      |
| [Kalico](https://docs.kalico.gg)               | `v0.12.0-529`   | `v2026.01.00`                  |
| [Moonraker](https://moonraker.readthedocs.io/) | `v0.8.0-309`    | `v0.9.0`                       |

The number after the dash counts the commits since that release, so
`v0.12.0-387` is 387 commits after `v0.12.0`. If Moonraker's `update_manager`
is configured, you can see your installed versions in
**Settings → Software Updates**.

Fluidd still connects to older versions, but some features may not work
correctly.

## Automated Updates

!!! tip "Recommended update order"
    1. Klipper — firmware changes may affect Moonraker or Fluidd behavior
    2. Moonraker — API changes should be applied before updating frontends
    3. Fluidd
    4. Other clients

    Klipper can be skipped if you have a reason to not update it immediately.

!!! note "Print in progress"
    Update requests are blocked while a print is in progress.

In order for this feature to be enabled, you need to configure Moonraker's
update plugin. See the
[Moonraker configuration](../configuration.md#example-configuration) docs. For
advanced options (custom repositories, pinned branches, etc.), see the
[Moonraker update_manager documentation](https://moonraker.readthedocs.io/en/latest/configuration/#update_manager).

![Update manager listing available updates for Klipper, Moonraker, and Fluidd](/assets/images/updates.png)

## Recovery

If an update fails and a component shows an **INVALID** status, Fluidd
provides a recovery button — click it to attempt automatic repair. Like the
update buttons, it is unavailable while printing or refreshing. If
recovery does not resolve the issue, you can update the component manually
via SSH (see [Manual Updates](#manual-updates) below) or reach out on
[Discord](https://discord.gg/GZ3D5tqfcF).

## Updating via KIAUH

If you installed Klipper, Moonraker, or Fluidd using
[KIAUH](https://github.com/dw-0/kiauh), you can also update them through the
KIAUH menu. Launch KIAUH and select the update option to update any installed
component.

## Manual Updates

On an already configured system, you can manually update as follows;

### Fluidd

```bash
# Update files
cd ~/fluidd
rm -R ./*
rm .version
wget -q -O fluidd.zip https://github.com/fluidd-core/fluidd/releases/latest/download/fluidd.zip
unzip fluidd.zip
rm fluidd.zip

# Restart services
sudo systemctl restart nginx
```

### Moonraker

For manual Moonraker updates, refer to the
[Moonraker installation docs](https://moonraker.readthedocs.io/en/latest/installation/)
as the update procedure has changed across versions. The basic steps are:

```bash
cd ~/moonraker
git pull
./scripts/install-moonraker.sh
sudo systemctl restart moonraker
```

### Klipper

Note, this guide does not cover MCU updates should one be required after a klipper update.

```bash
cd ~/klipper
git pull
sudo systemctl restart klipper
```

### Host Restart

If you wish to restart your host;

```bash
# To reboot your host.
sudo reboot
```
