import { TinyColor } from '@ctrl/tinycolor'
import Vue from 'vue'
import Component from 'vue-class-component'
import type { AppFileWithMeta } from '@/store/files/types'
import type { Spool } from '@/store/spoolman/types'
import type { MmuGateDetails, SlicerToolDetails, MmuUnitDetails } from '@/types'
import {
  mmuEffectiveConfig,
  mmuEndstopName,
  mmuSensorKey,
  SENSOR_ENTRY,
  SENSOR_EXIT,
  SENSOR_SHARED_EXIT
} from '@/util/mmu'

export interface MmuBufferStatus {
  modelled?: number | null
  tension?: boolean | null
  compression?: boolean | null
  range?: number
  maxRange?: number
  springState?: string
}

export function mmuHasBuffer(
  state: string | null | undefined,
  unitConfig: Record<string, unknown> | undefined,
  hasSensors: boolean
) {
  if (state === null || state === 'unavailable') return false
  if (unitConfig) return mmuBufferName(unitConfig) !== undefined

  return hasSensors
}

export function mmuBufferName(unitConfig: Record<string, unknown> | undefined) {
  const buffer = unitConfig?.buffer

  return typeof buffer === 'string' && buffer !== '' ? buffer : undefined
}

export function mmuBufferArrows(
  tension: boolean | null | undefined,
  compression: boolean | null | undefined
) {
  if (tension && compression) return 'neutral'
  if (tension) return 'tension'
  if (compression) return 'compression'

  return ''
}

export function mmuBufferLabel(
  state: string | null | undefined,
  tension: boolean | null | undefined,
  compression: boolean | null | undefined
) {
  if (state === 'tension') return 'tension'
  if (state === 'compressed') return 'compression'
  if (state === 'neutral') return tension && compression ? 'neutral' : ''
  if (state === 'inactive' || state === 'disabled') return state

  return ''
}

export function mmuBufferPiston(buffer: MmuBufferStatus) {
  const maximum = Math.max(0, buffer.maxRange ?? buffer.range ?? 1) || 1
  const range = Math.min(maximum, Math.max(0, buffer.range ?? maximum))
  const center = maximum / 2

  let position = Math.max(0, Math.min(maximum, center + ((buffer.modelled ?? 0) * range) / 2))
  // a switch sits at the end of the range, a buffer sprung that way rests at the end of its travel
  const tensionEnd = buffer.springState === 'tension' ? 0 : center - range / 2
  const compressionEnd = buffer.springState === 'compression' ? maximum : center + range / 2
  if (buffer.tension && !buffer.compression) position = Math.min(position, tensionEnd)
  if (buffer.compression && !buffer.tension) position = Math.max(position, compressionEnd)

  return position / maximum
}

@Component({})
export default class MmuMixin extends Vue {
  get mmuState(): Klipper.MmuState | undefined {
    return this.$typedState.printer.printer.mmu
  }

  get hasMmu(): boolean {
    return this.mmuState != null
  }

  get hasEncoder(): boolean {
    return this.mmuState?.encoder != null
  }

  /*
   * Select encoder properties
   */
  get encoderPos(): number {
    return Math.round(this.mmuState?.encoder?.encoder_pos ?? 0)
  }

  get encoderEnabled(): boolean {
    return this.mmuState?.encoder?.enabled ?? false
  }

  get encoderDesiredHeadroom(): number {
    return this.mmuState?.encoder?.desired_headroom ?? 0
  }

  get encoderDetectionLength(): number {
    return this.mmuState?.encoder?.detection_length ?? 0
  }

  get encoderDetectionMode(): number {
    return this.mmuState?.flowguard?.encoder_mode ?? this.mmuState?.encoder?.detection_mode ?? 0
  }

  get encoderFlowRate(): number {
    return this.mmuState?.encoder?.flow_rate ?? 0
  }

  /*
   * All Happy Hare mmu_machine printer variables
   */
  get numUnits(): number {
    return this.$typedState.printer.printer.mmu_machine?.num_units ?? 1
  }

  unitDetails(unitIndex: number): MmuUnitDetails {
    const unitRef = `unit_${unitIndex}` as Klipper.MmuUnitKey

    const mmuMachine = this.$typedState.printer.printer.mmu_machine

    return {
      name: mmuMachine?.[unitRef]?.name ?? 'Unit',
      vendor: mmuMachine?.[unitRef]?.vendor ?? 'Other',
      version: mmuMachine?.[unitRef]?.version ?? '1.0',
      numGates: mmuMachine?.[unitRef]?.num_gates ?? 1,
      firstGate: mmuMachine?.[unitRef]?.first_gate ?? 0,
      selectorType: mmuMachine?.[unitRef]?.selector_type ?? 'VirtualSelector',
      variableRotationDistances: mmuMachine?.[unitRef]?.variable_rotation_distances ?? true,
      variableBowdenLengths: mmuMachine?.[unitRef]?.variable_bowden_lengths ?? true,
      requireBowdenMove: mmuMachine?.[unitRef]?.require_bowden_move ?? true,
      filamentAlwaysGripped: mmuMachine?.[unitRef]?.filament_always_gripped ?? false,
      canCrossload: mmuMachine?.[unitRef]?.can_crossload ?? false,
      hasBypass: mmuMachine?.[unitRef]?.has_bypass ?? false,
      multiGear: mmuMachine?.[unitRef]?.multi_gear ?? false,
      environmentSensor: mmuMachine?.[unitRef]?.environment_sensor ?? '',
      filamentHeater: mmuMachine?.[unitRef]?.filament_heater ?? '',
      environmentSensors: mmuMachine?.[unitRef]?.environment_sensors,
      filamentHeaters: mmuMachine?.[unitRef]?.filament_heaters
    }
  }

  gateUnitIndex(gateIndex: number): number {
    const mmuMachine = this.$typedState.printer.printer.mmu_machine

    for (let i = 0; i < this.numUnits; i++) {
      const unit = mmuMachine?.[`unit_${i}` as Klipper.MmuUnitKey]

      if (
        unit != null &&
        gateIndex >= unit.first_gate &&
        gateIndex < unit.first_gate + unit.num_gates
      ) {
        return i
      }
    }

    return -1
  }

  // Happy Hare 4.x: `extruder_name` in `[mmu_unit <name>]`; 3.x: `extruder` in `[mmu]`
  gateExtruderName(gateIndex: number): string {
    const printer = this.$typedState.printer.printer
    const settings = printer.configfile.settings
    const unitIndex = this.gateUnitIndex(gateIndex)
    const unit =
      unitIndex >= 0 ? printer.mmu_machine?.[`unit_${unitIndex}` as Klipper.MmuUnitKey] : undefined
    const unitSettings = unit ? settings[`mmu_unit ${unit.name}`.toLowerCase()] : undefined

    return (unitSettings ? unitSettings.extruder_name : settings.mmu?.extruder) ?? 'extruder'
  }

  /*
   * All Happy Hare mmu printer variables
   */
  get enabled(): boolean {
    return this.mmuState?.enabled ?? false
  }

  get numGates(): number {
    return this.mmuState?.num_gates ?? 0
  }

  get printState(): string {
    return this.mmuState?.print_state ?? 'ready'
  }

  get isPrinting(): boolean {
    return ['started', 'printing'].includes(this.printState)
  }

  get isInPrint(): boolean {
    return ['printing', 'pause_locked', 'paused'].includes(this.printState)
  }

  get isMmuPaused(): boolean {
    return ['pause_locked', 'paused'].includes(this.printState)
  }

  get isMmuPausedAndLocked(): boolean {
    return ['pause_locked'].includes(this.printState)
  }

  get isHomed(): boolean {
    return this.mmuState?.is_homed ?? false
  }

  get unit(): number {
    return this.mmuState?.unit ?? this.UNIT_UNKNOWN
  }

  readonly UNIT_UNKNOWN: number = -1

  get gate(): number {
    return this.mmuState?.gate ?? this.TOOL_GATE_UNKNOWN
  }

  get tool(): number {
    return this.mmuState?.tool ?? this.TOOL_GATE_UNKNOWN
  }

  readonly TOOL_GATE_UNKNOWN: number = -1
  readonly TOOL_GATE_BYPASS: number = -2

  get numToolchanges(): number {
    return this.mmuState?.num_toolchanges ?? 0
  }

  get lastTool(): number {
    return this.mmuState?.last_tool ?? this.TOOL_GATE_UNKNOWN
  }

  get nextTool(): number {
    return this.mmuState?.next_tool ?? this.TOOL_GATE_UNKNOWN
  }

  get toolchangePurgeVolue(): number {
    return this.mmuState?.toolchange_purge_volume ?? 0
  }

  get lastToolchange(): string {
    return this.mmuState?.last_toolchange ?? ''
  }

  get operation(): string {
    return this.mmuState?.operation ?? ''
  }

  get filament(): string {
    return this.mmuState?.filament ?? ''
  }

  get filamentPosition(): string {
    const position = this.mmuState?.filament_position_live ?? this.mmuState?.filament_position

    return (position ?? 0).toFixed(1)
  }

  get filamentPos(): number {
    return this.mmuState?.filament_pos ?? this.FILAMENT_POS_UNKNOWN
  }

  readonly FILAMENT_POS_UNKNOWN: number = -1
  readonly FILAMENT_POS_UNLOADED: number = 0 // Parked in gate
  readonly FILAMENT_POS_HOMED_GATE: number = 1 // Homed at either gate or gear sensor (currently assumed mutually exclusive sensors)
  readonly FILAMENT_POS_START_BOWDEN: number = 2 // Point of fast load portion
  readonly FILAMENT_POS_IN_BOWDEN: number = 3 // Some unknown position in the bowden
  readonly FILAMENT_POS_END_BOWDEN: number = 4 // End of fast load portion
  readonly FILAMENT_POS_HOMED_ENTRY: number = 5 // Homed at entry sensor
  readonly FILAMENT_POS_HOMED_EXTRUDER: number = 6 // Collision homing case at extruder gear entry
  readonly FILAMENT_POS_EXTRUDER_ENTRY: number = 7 // Past extruder gear entry
  readonly FILAMENT_POS_HOMED_TS: number = 8 // Homed at toolhead sensor
  readonly FILAMENT_POS_IN_EXTRUDER: number = 9 // In extruder past toolhead sensor
  readonly FILAMENT_POS_LOADED: number = 10 // Homed to nozzle

  get filamentDirection(): number {
    return this.mmuState?.filament_direction ?? this.DIRECTION_UNKNOWN
  }

  readonly DIRECTION_LOAD: number = 1
  readonly DIRECTION_UNKNOWN: number = 0
  readonly DIRECTION_UNLOAD: number = -1

  get bowdenProgress(): number {
    return this.mmuState?.bowden_progress ?? -1
  }

  get ttgMap(): number[] {
    return this.mmuState?.ttg_map ?? []
  }

  get endlessSpoolGroups(): number[] {
    return this.mmuState?.endless_spool_groups ?? []
  }

  get gateStatus(): number[] {
    return this.mmuState?.gate_status ?? []
  }

  readonly GATE_UNKNOWN: number = -1
  readonly GATE_EMPTY: number = 0
  readonly GATE_AVAILABLE: number = 1 // Available to load from either buffer or spool
  readonly GATE_AVAILABLE_FROM_BUFFER: number = 2

  get gateFilamentName(): string[] {
    return this.mmuState?.gate_filament_name ?? []
  }

  get gateMaterial(): string[] {
    return this.mmuState?.gate_material ?? []
  }

  get gateColor(): string[] {
    return this.mmuState?.gate_color ?? []
  }

  get gateTemperature(): number[] {
    return this.mmuState?.gate_temperature ?? []
  }

  get gateSpoolId(): number[] {
    return this.mmuState?.gate_spool_id ?? []
  }

  get gateSpeedOverride(): number[] {
    return this.mmuState?.gate_speed_override ?? []
  }

  get gateMap(): MmuGateDetails[] {
    return this.gateStatus.map((_, index) => this.gateDetails(index))
  }

  gateDetails(gateIndex: number): MmuGateDetails {
    const gd: MmuGateDetails = {
      index: gateIndex,
      status: -1,
      filamentName: this.$t('app.mmu.label.unknown').toString(),
      material: this.$t('app.mmu.label.unknown').toString(),
      vendor: '',
      color: this.NO_FILAMENT_COLOR,
      temperature: -1,
      spoolId: -1,
      speedOverride: 100,
      endlessSpoolGroup: null
    }

    if (gateIndex === this.TOOL_GATE_BYPASS) {
      // While the selector moves to the bypass, `gate` already reports it but `active_filament` still
      // describes the previous gate. `tool` only changes once the bypass is actually selected.
      if (this.gate === gateIndex && this.tool === gateIndex) {
        const filament = this.mmuState?.active_filament
        // Moonraker's active spool is a separate selection, so only use it as a last resort
        const spoolId =
          (this.supportsBypassFilament
            ? filament?.spool_id
            : this.$typedState.spoolman.activeSpool) ?? -1
        const spoolFilament = this.spoolmanSpool(spoolId)?.filament
        gd.filamentName = filament?.filament_name || spoolFilament?.name || gd.filamentName
        gd.material = filament?.material || spoolFilament?.material || gd.material
        gd.vendor = filament?.vendor || gd.vendor
        gd.color = this.fromColorString(filament?.color || spoolFilament?.color_hex || null)
        gd.temperature = filament?.temperature ?? spoolFilament?.settings_extruder_temp ?? -1
        gd.spoolId = spoolId
      }
    } else {
      gd.status = this.mmuState?.gate_status?.[gateIndex] ?? -1
      gd.filamentName = this.mmuState?.gate_filament_name?.[gateIndex] || gd.filamentName
      gd.material = this.mmuState?.gate_material?.[gateIndex] || gd.material
      gd.vendor = this.mmuState?.gate_vendor?.[gateIndex] || gd.vendor
      gd.color = this.fromColorString(this.mmuState?.gate_color[gateIndex] ?? '')
      gd.temperature = this.mmuState?.gate_temperature?.[gateIndex] ?? -1
      gd.spoolId = this.mmuState?.gate_spool_id?.[gateIndex] ?? -1
      gd.speedOverride = this.mmuState?.gate_speed_override?.[gateIndex] ?? 100
      gd.endlessSpoolGroup = this.mmuState?.endless_spool_groups?.[gateIndex] ?? gateIndex
    }
    return gd
  }

  spoolmanSpool(spoolId: number | null): Spool | undefined {
    if (spoolId != null) {
      return this.$typedGetters['spoolman/getSpoolById'](spoolId)
    }
  }

  // return this.mmuState.gate_color_rgb
  // return this.mmuState.slicer_color_rgb
  // return this.mmuState.tool_extrusion_multipliers
  // return this.mmuState.tool_speed_multipliers

  get slicerToolMap() {
    return this.mmuState?.slicer_tool_map
  }

  toolDetails(toolIndex: number, file?: AppFileWithMeta | null): SlicerToolDetails {
    const td: SlicerToolDetails = {
      color: '',
      material: this.$t('app.mmu.label.unknown').toString(),
      temp: -1,
      name: this.$t('app.mmu.label.unknown').toString(),
      inUse: false
    }

    // Have file so use metadata
    if (file) {
      // Different slicers use extruder/filament colors differently
      let c1, c2
      switch (file.slicer) {
        case 'OrcaSlicer':
        case 'BambuStudio':
          c1 = file.filament_colors ?? []
          c2 = file.extruder_colors ?? []
          break
        case 'SuperSlicer':
        default: // Assume PrusaSlicer
          c1 = file.extruder_colors ?? []
          c2 = file.filament_colors ?? []
          break
      }
      const colors = c1.every((c: string) => c === '') ? c2 : c1
      td.color =
        colors.length > toolIndex
          ? this.fromColorString(colors[toolIndex])
          : this.fromColorString('')
      const materials = file.filament_type ?? []
      td.material =
        materials.length > toolIndex
          ? materials[toolIndex]
          : this.$t('app.mmu.label.unknown').toString()
      const temps = file.filament_temps ?? []
      td.temp = temps.length > toolIndex ? temps[toolIndex] : -1
      const names = file.filament_name ?? []
      td.name =
        names.length > toolIndex ? names[toolIndex] : this.$t('app.mmu.label.unknown').toString()
      const referencedTools = file.referenced_tools ?? []
      td.inUse = referencedTools?.includes(toolIndex) ?? false
    } else {
      // Use Happy Hare's slicer_tool_map
      td.color = this.fromColorString(
        this.mmuState?.slicer_tool_map?.tools?.[toolIndex]?.color ?? ''
      )
      td.material =
        this.mmuState?.slicer_tool_map?.tools?.[toolIndex]?.material ||
        this.$t('app.mmu.label.unknown').toString()
      td.temp = this.mmuState?.slicer_tool_map?.tools?.[toolIndex]?.temp ?? -1
      td.name =
        this.mmuState?.slicer_tool_map?.tools?.[toolIndex]?.name ||
        this.$t('app.mmu.label.unknown').toString()
      td.inUse = this.mmuState?.slicer_tool_map?.tools?.[toolIndex]?.in_use || false
    }
    return td
  }

  get action(): string | undefined {
    return this.mmuState?.action
  }

  readonly ACTION_IDLE = 'Idle'
  readonly ACTION_LOADING = 'Loading'
  readonly ACTION_LOADING_EXTRUDER = 'Loading Ext'
  readonly ACTION_UNLOADING = 'Unloading'
  readonly ACTION_UNLOADING_EXTRUDER = 'Exiting Ext'
  readonly ACTION_FORMING_TIP = 'Forming Tip'
  readonly ACTION_CUTTING_TIP = 'Cutting Tip'
  readonly ACTION_HEATING = 'Heating'
  readonly ACTION_CHECKING = 'Checking'
  readonly ACTION_HOMING = 'Homing'
  readonly ACTION_SELECTING = 'Selecting'
  readonly ACTION_CUTTING_FILAMENT = 'Cutting Filament'
  readonly ACTION_PURGING = 'Purging'

  // Happy Hare 4.x always has a bypass and may stop reporting `has_bypass`
  get hasBypass(): boolean {
    return this.mmuState?.has_bypass ?? true
  }

  // Happy Hare 3.x never reports the bypass filament. `gate_vendor` was added in 4.0.
  get supportsBypassFilament(): boolean {
    return this.mmuState?.gate_vendor != null
  }

  get syncDrive(): boolean {
    return this.mmuState?.sync_drive ?? false
  }

  get syncFeedbackState(): string {
    const state = this.mmuState?.sync_feedback_state ?? this.SYNC_FEEDBACK_NONE

    return state === this.SYNC_FEEDBACK_EXPANDED ? this.SYNC_FEEDBACK_TENSION : state
  }

  readonly SYNC_FEEDBACK_COMPRESSED = 'compressed'
  readonly SYNC_FEEDBACK_TENSION = 'tension'
  readonly SYNC_FEEDBACK_EXPANDED = 'expanded' // `tension` before Happy Hare 3.4.1
  readonly SYNC_FEEDBACK_NEUTRAL = 'neutral'
  readonly SYNC_FEEDBACK_NONE = ''

  get hasFilamentProportionalSensor(): boolean {
    return this.sensorKey('filament_proportional') !== undefined
  }

  get hasSyncFeedback(): boolean {
    const hasSensors = ['filament_compression', 'filament_tension', 'filament_proportional'].some(
      sensor => this.sensorKey(sensor) !== undefined
    )

    return mmuHasBuffer(this.mmuState?.sync_feedback_state, this.mmuUnitConfig, hasSensors)
  }

  get mmuUnitConfig(): Record<string, unknown> | undefined {
    const mmuMachine = this.$typedState.printer.printer.mmu_machine
    const unitName =
      mmuMachine?.[`unit_${Math.max(this.unit, 0)}` as Klipper.MmuUnitKey]?.name ?? ''

    return this.$typedState.printer.printer.configfile?.settings?.[
      `mmu_unit ${unitName}`.toLowerCase()
    ]
  }

  get mmuBufferName(): string | undefined {
    return mmuBufferName(this.mmuUnitConfig)
  }

  get syncFeedbackEnabled(): boolean {
    return this.mmuState?.sync_feedback_enabled ?? false
  }

  get syncFeedbackBiasModelled(): number {
    return this.mmuState?.sync_feedback_bias_modelled ?? 0
  }

  get reasonForPause(): string {
    return this.mmuState?.reason_for_pause ?? ''
  }

  get spoolmanSupport(): string {
    return this.mmuState?.spoolman_support ?? 'off'
  }

  readonly SPOOLMAN_OFF = 'off' // Spoolman disabled
  readonly SPOOLMAN_READONLY = 'readonly' // Get filament attributes only
  readonly SPOOLMAN_PUSH = 'push' // Local gatemap is the source of truth
  readonly SPOOLMAN_PULL = 'pull' // Spoolman db is the source of truth

  get sensors(): Record<string, boolean | null> {
    return this.mmuState?.sensors ?? {}
  }

  readonly SENSOR_ENTRY = SENSOR_ENTRY
  readonly SENSOR_EXIT = SENSOR_EXIT
  readonly SENSOR_SHARED_EXIT = SENSOR_SHARED_EXIT

  sensorKey(sensorName: string): string | undefined {
    return mmuSensorKey(this.mmuState?.sensors, sensorName)
  }

  readonly ESPOOLER_REWIND = 'rewind'
  readonly ESPOOLER_ASSIST = 'assist'

  get dryingState() {
    return this.mmuState?.drying_state ?? []
  }

  readonly DRYING_STATE_ACTIVE = 'active'
  readonly DRYING_STATE_QUEUED = 'queued'
  readonly DRYING_STATE_COMPLETE = 'complete'
  readonly DRYING_STATE_CANCELED = 'canceled'
  readonly DRYING_STATE_CANCELLED = 'cancelled'
  readonly DRYING_STATUS_NONE = ''

  /*
   * Optional printer variables based on selector type
   */
  get servo(): string {
    return (
      this.mmuState?.selector?.servo ??
      this.mmuState?.servo ??
      this.$t('app.mmu.label.unknown').toString()
    )
  }

  get grip(): string {
    return (
      this.mmuState?.selector?.grip ??
      this.mmuState?.grip ??
      this.$t('app.mmu.label.unknown').toString()
    )
  }

  /*
   * Selective Happy Hare configuration parameters
   */

  get mmuSettings(): Record<string, unknown> {
    const printer = this.$typedState.printer.printer
    const unit = printer.mmu_machine?.[`unit_${Math.max(this.unit, 0)}` as Klipper.MmuUnitKey]

    return mmuEffectiveConfig(
      printer.configfile.settings,
      this.mmuState?.config_changes ?? {},
      unit?.name ?? ''
    )
  }

  get configGateHomingEndstop(): string {
    const endstop = this.mmuSettings.gate_homing_endstop

    return mmuEndstopName(typeof endstop === 'string' ? endstop : 'encoder')
  }

  get configExtruderHomingEndstop(): string {
    const endstop = this.mmuSettings.extruder_homing_endstop

    return typeof endstop === 'string' ? endstop : 'none'
  }

  get configExtruderForceHoming(): boolean {
    return Number(this.mmuSettings.extruder_force_homing ?? 0) === 1
  }

  get configTMacroColor(): string {
    const color = this.mmuSettings.t_macro_color

    return typeof color === 'string' ? color : 'slicer'
  }

  readonly T_MACRO_COLOR_OPTIONS: string[] = ['slicer', 'allgates', 'gatemap', 'off']

  get varsCalibrationBowdenLengths(): number[] {
    return this.$typedState.printer.printer.save_variables?.variables
      ?.mmu_calibration_bowden_lengths
  }

  get bowdenLength(): number | undefined {
    const unit = this.unitDetails(Math.max(this.unit, 0))
    const variables: Record<string, unknown> =
      this.$typedState.printer.printer.save_variables?.variables ?? {}
    // Happy Hare 4.x: one list per unit; 3.x: one list for the gates of all units
    const unitLengths = variables[`mmu_${unit.name}_bowden_lengths`.toLowerCase()]
    const lengths = unitLengths ?? variables.mmu_calibration_bowden_lengths
    if (!Array.isArray(lengths)) return undefined

    const firstGate = unitLengths ? unit.firstGate : 0
    const gate = unit.variableBowdenLengths ? this.gate - firstGate : 0
    const length = lengths[gate] ?? lengths[0]

    return typeof length === 'number' && length > 0 ? length : undefined
  }

  get varsFilamentRemaining(): number {
    return (
      this.mmuState?.filament_cut_fragment ??
      this.$typedState.printer.printer.save_variables?.variables?.mmu_state_filament_remaining ??
      0
    )
  }

  get varsFilamentRemainingColor(): string {
    const color =
      this.mmuState?.filament_remaining_color ??
      this.$typedState.printer.printer.save_variables?.variables
        ?.mmu_state_filament_remaining_color ??
      ''
    if (color) return this.fromColorString(color)
    return color
  }

  get macroVarsLedEnable(): boolean {
    return this.$typedState.printer.printer['gcode_macro _MMU_LED_VARS']?.led_enable ?? false
  }

  get macroVarsLedAnimation(): boolean {
    return this.$typedState.printer.printer['gcode_macro _MMU_LED_VARS']?.led_animation ?? true
  }

  get macroVarsDefaultEntryEffect(): string {
    return (
      this.$typedState.printer.printer['gcode_macro _MMU_LED_VARS']?.default_entry_effect ?? 'off'
    )
  }

  get macroVarsDefaultExitEffect(): string {
    return (
      this.$typedState.printer.printer['gcode_macro _MMU_LED_VARS']?.default_exit_effect ?? 'off'
    )
  }

  get macroVarsDefaultStatusEffect(): string {
    return (
      this.$typedState.printer.printer['gcode_macro _MMU_LED_VARS']?.default_status_effect ?? 'off'
    )
  }

  readonly LED_OPTIONS = ['off', 'gate_status', 'filament_color', 'slicer_color'] as const
  readonly LED_STATUS_OPTIONS = [...this.LED_OPTIONS, 'on'] as const

  get macroVarsAutomapStrategy(): string {
    return (
      this.$typedState.printer.printer['gcode_macro _MMU_SOFTWARE_VARS']?.automap_strategy ?? 'none'
    )
  }

  readonly AUTOMAP_OPTIONS = [
    'none',
    'filament_name',
    'material',
    'color',
    'closest_color',
    'spool_id'
  ] as const

  /*
   * Miscellaneous
   */

  get spoolWidth(): number {
    if (this.numGates <= 8) return 56
    if (this.numGates <= 16) return 48
    return 40
  }

  gateText(gate: number): string {
    return gate === -1 ? '?' : gate === this.TOOL_GATE_BYPASS ? 'Bypass' : '@' + gate
  }

  toolText(tool: number): string {
    return tool === -1 ? 'T?' : tool === this.TOOL_GATE_BYPASS ? 'Bypass' : 'T' + tool
  }

  // Empty string if nothing to report
  get toolchangeText(): string {
    if (this.nextTool === this.TOOL_GATE_UNKNOWN) return ''
    const fromText =
      this.lastTool !== this.TOOL_GATE_UNKNOWN
        ? ` from ${this.lastTool === this.TOOL_GATE_BYPASS ? 'Bypass' : `T${this.lastTool}`}`
        : ''
    const toText = ` to ${this.nextTool === this.TOOL_GATE_BYPASS ? 'Bypass' : `T${this.nextTool}`}`
    return `Changing tool${fromText}${toText}`
  }

  get canSend(): boolean {
    const idleTimeout = this.$typedState.printer.printer.idle_timeout?.state
    return !['Printing'].includes(idleTimeout)
  }

  /*
   * Helper functions
   */

  // Fix Happy Hare color strings (# problematic in klipper CLI)
  readonly NO_FILAMENT_COLOR = '#808182E3'
  fromColorString(color: string | null): string {
    return color ? new TinyColor(color).toHex8String().toUpperCase() : this.NO_FILAMENT_COLOR
  }
}
