import Vue from 'vue'
import Component from 'vue-class-component'
import type { AppFile, AppFileWithMeta } from '@/store/files/types'
import type { Spool } from '@/store/spoolman/types'

// AFC's default full-spool weight (g) when no initial_weight is tracked (e.g. no Spoolman spool)
const AFC_DEFAULT_SPOOL_WEIGHT = 1000

@Component
export default class AfcMixin extends Vue {
  get afc(): Klipper.AfcState | undefined {
    return this.$typedState.printer.printer.AFC
  }

  get afcExtruders(): string[] {
    return this.afc?.extruders ?? []
  }

  get afcHubs(): string[] {
    return this.afc?.hubs ?? []
  }

  get afcUnits(): string[] {
    return this.afc?.units ?? []
  }

  get afcLanes(): string[] {
    return this.afc?.lanes ?? []
  }

  get afcLoadedSpools(): Record<number, string> {
    const loadedSpools = this.afcLanes.reduce<Record<number, string>>((loadedSpools, laneName) => {
      const lane = this.getAfcLaneObject(laneName)

      if (lane?.spool_id) {
        loadedSpools[lane.spool_id] = lane.name
      }

      return loadedSpools
    }, {})

    return loadedSpools
  }

  get afcErrorState(): boolean {
    return this.afc?.error_state === true
  }

  get afcHasToolchanger(): boolean {
    const printerState = this.$typedState.printer.printer

    // AFC_Toolchanger has to be registered as a named section in klipper config
    return Object.keys(printerState).some(key => key.startsWith('AFC_Toolchanger '))
  }

  get afcCurrentLane(): Klipper.AfcLaneState | undefined {
    const laneName = this.afc?.current_load ?? this.afc?.current_lane

    if (laneName != null) {
      return this.getAfcLaneObject(laneName)
    }
  }

  get afcCurrentBuffer(): Klipper.AfcBufferState | undefined {
    const bufferName = this.afcCurrentLane?.buffer

    if (bufferName != null) {
      return this.getAfcBufferObject(bufferName)
    }
  }

  get afcCurrentState(): Klipper.AfcStateState {
    return this.afc?.current_state ?? 'Idle'
  }

  get afcExistsSpoolman(): boolean {
    return this.$typedGetters['server/componentSupport']('spoolman')
  }

  get afcShowFilamentName(): boolean {
    return this.$typedState.config.uiSettings.afc.showFilamentName
  }

  get afcShowLaneInfinite(): boolean {
    return this.$typedState.config.uiSettings.afc.showLaneInfinite
  }

  get afcShowUnitIcons(): boolean {
    return this.$typedState.config.uiSettings.afc.showUnitIcons
  }

  get afcShowTd1Color(): boolean {
    return this.$typedState.config.uiSettings.afc.showTd1Color
  }

  get afcHiddenExtruders(): string[] {
    return this.$typedState.config.uiSettings.afc.hiddenExtruders
  }

  get afcHiddenUnits(): string[] {
    return this.$typedState.config.uiSettings.afc.hiddenUnits
  }

  getAfcLaneObject(lane: string): Klipper.AfcLaneState | undefined {
    const printerState = this.$typedState.printer.printer

    return printerState[`AFC_stepper ${lane}`] ?? printerState[`AFC_lane ${lane}`]
  }

  getAfcLaneSettings(
    lane: string
  ): Klipper.AfcLaneSettings | Klipper.AfcStepperSettings | undefined {
    const printerSettings: Klipper.SettingsState = this.$typedGetters['printer/getPrinterSettings']

    return (
      printerSettings[`afc_stepper ${lane.toLowerCase()}`] ??
      printerSettings[`afc_lane ${lane.toLowerCase()}`]
    )
  }

  getAfcExtruderObject(extruder: string): Klipper.AfcExtruderState | undefined {
    return this.$typedState.printer.printer[`AFC_extruder ${extruder}`]
  }

  getAfcExtruderSettings(extruder: string): Klipper.AfcExtruderSettings | undefined {
    const printerSettings: Klipper.SettingsState = this.$typedGetters['printer/getPrinterSettings']

    return printerSettings[`afc_extruder ${extruder.toLowerCase()}`]
  }

  getAfcBufferObject(buffer: string): Klipper.AfcBufferState | undefined {
    return this.$typedState.printer.printer[`AFC_buffer ${buffer}`]
  }

  getAfcBufferSettings(buffer: string): Klipper.AfcBufferSettings | undefined {
    const printerSettings: Klipper.SettingsState = this.$typedGetters['printer/getPrinterSettings']

    return printerSettings[`afc_buffer ${buffer.toLowerCase()}`]
  }

  getAfcHubObject(hub: string): Klipper.AfcHubState | undefined {
    return this.$typedState.printer.printer[`AFC_hub ${hub}`]
  }

  getAfcHubSettings(hub: string): Klipper.AfcHubSettings | undefined {
    const printerSettings: Klipper.SettingsState = this.$typedGetters['printer/getPrinterSettings']

    return printerSettings[`afc_hub ${hub.toLowerCase()}`]
  }

  // ─── Lane spool helpers ───────────────────────────────────────────────────
  // Single method returning all resolved lane + spool data so each component
  // does not need to call individual accessors or implement its own look-ups.

  getAfcLaneInfo(lane: string): Klipper.AfcSpoolLaneInfo {
    const laneObj = this.getAfcLaneObject(lane)

    const spoolId = laneObj?.spool_id ?? undefined
    const spool: Spool | null = spoolId
      ? (this.$typedGetters['spoolman/getSpoolById'](spoolId) ?? null)
      : null

    // Color: td1_color (when enabled) → spoolman color_hex → lane color
    const td1Color = this.afc?.td1_present && this.afcShowTd1Color ? laneObj?.td1_color : undefined

    let color: string
    if (td1Color) {
      color = `#${td1Color}`
    } else if (spool?.filament?.color_hex) {
      color = `#${spool.filament.color_hex.replace(/^#/, '')}`
    } else {
      color = laneObj?.color || ''
    }

    // Multi-color: a TD-1 reading is one measured color, so it replaces the filament colors.
    // A spool color wins over the lane, as for the single color: the lane's colors
    // only count when the linked spool has no color
    let colors: string[] = [color]
    let colorDirection: Moonraker.Spoolman.FilamentMultiColorDirection | undefined
    if (!td1Color) {
      const spoolColors = spool?.filament?.colors ?? []
      const laneColors = laneObj?.multi_color_hexes ?? []
      if (spoolColors.length > 1) {
        colors = spoolColors
        colorDirection = spool?.filament?.multi_color_direction
      } else if (spoolColors.length === 0 && laneColors.length > 1) {
        colors = laneColors.map(x => `#${x.replace(/^#/, '')}`)
        // AFC reports the lane's color mode as 'gradient' or 'coaxial'
        colorDirection = laneObj?.color_mode === 'coaxial' ? 'coaxial' : 'longitudinal'
      }
    }

    const material = spool?.filament?.material || laneObj?.material || ''
    const remainingWeight = spool?.remaining_weight ?? laneObj?.weight
    const fullWeight = spool?.initial_weight ?? laneObj?.initial_weight ?? AFC_DEFAULT_SPOOL_WEIGHT

    let spoolPercent = 100
    if (remainingWeight != null && fullWeight != null && fullWeight > 0) {
      spoolPercent = Math.min(100, Math.round((remainingWeight / fullWeight) * 100))
    }

    const spoolmanBase: string | undefined = this.$typedGetters['spoolman/getSpoolmanUrl']
    const spoolUrl =
      spoolmanBase && spoolId
        ? `${spoolmanBase.replace(/\/$/, '')}/spool/show/${spoolId}`
        : undefined

    return {
      spoolId,
      spool,
      color,
      colors,
      colorDirection,
      material,
      filamentVendor: spool?.filament?.vendor?.name || laneObj?.spool_vendor || undefined,
      filamentName: spool?.filament?.name || laneObj?.filament_name || undefined,
      filamentId: laneObj?.filament_id || undefined,
      remainingWeight,
      fullWeight,
      spoolPercent,
      usedWeight: spool?.used_weight ?? undefined,
      extruderTemp: spool?.filament?.settings_extruder_temp ?? laneObj?.extruder_temp ?? undefined,
      bedTemp: spool?.filament?.settings_bed_temp ?? laneObj?.bed_temp ?? undefined,
      spoolUrl,
      filamentLoaded: laneObj ? laneObj?.prep && laneObj?.load : undefined
    }
  }

  shouldShowAfcDialog(fileWithMeta: AppFileWithMeta | AppFile | undefined): boolean {
    if (this.afc == null) return false
    // File not in store yet (e.g. reprint): open anyway, the dialog fetches metadata
    if (fileWithMeta == null) return true
    return (
      'filament_weights' in fileWithMeta && (fileWithMeta.filament_weights ?? []).some(w => w > 0)
    )
  }
}
