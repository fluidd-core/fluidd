<template>
  <collapsable-card
    :title="$t('app.general.title.tool')"
    icon="$printer3dNozzle"
    draggable
    layout-path="dashboard.toolhead-card"
  >
    <template #title="{ inLayout }">
      <v-icon left> $printer3dNozzle </v-icon>
      <span class="font-weight-light">{{ $t('app.general.title.tool') }}</span>

      <template v-if="klippyReady && hasExtruder && !inLayout">
        <v-tooltip
          v-if="extruderDisconnected"
          bottom
        >
          <template #activator="{ on, attrs }">
            <v-icon
              v-bind="attrs"
              class="ml-3"
              color="warning"
              small
              v-on="on"
            >
              $warning
            </v-icon>
          </template>
          <span>{{ $t('app.general.label.disconnected') }}</span>
        </v-tooltip>

        <v-tooltip
          v-else-if="!extruderReady"
          bottom
        >
          <template #activator="{ on, attrs }">
            <v-icon
              v-bind="attrs"
              class="ml-3"
              color="info"
              v-on="on"
            >
              $snowflakeAlert
            </v-icon>
          </template>
          <span
            v-safe-html="
              $t('app.tool.tooltip.extruder_disabled', { min: activeExtruder?.min_extrude_temp })
            "
          />
        </v-tooltip>

        <v-tooltip
          v-else-if="extruderMovementDirection"
          bottom
        >
          <template #activator="{ on, attrs }">
            <v-icon
              v-bind="attrs"
              class="ml-3"
              :color="extruderMovementDirection < 0 ? 'red' : 'green'"
              v-on="on"
            >
              {{ extruderMovementDirection < 0 ? '$retract' : '$extrude' }}
            </v-icon>
          </template>
          <span>{{
            extruderMovementDirection < 0
              ? $t('app.tool.tooltip.retracting')
              : $t('app.tool.tooltip.extruding')
          }}</span>
        </v-tooltip>
      </template>
    </template>

    <template #menu>
      <app-btn-collapse-group :collapsed="narrow">
        <app-btn
          v-if="isManualProbeActive"
          :disabled="!klippyReady || printerPrinting"
          small
          class="me-1 my-1"
          @click="manualProbeDialogOpen = true"
        >
          {{ $t('app.tool.tooltip.manual_probe') }}
        </app-btn>

        <app-btn
          v-if="isBedScrewsAdjustActive"
          :disabled="!klippyReady || printerPrinting || !allHomed"
          small
          class="me-1 my-1"
          @click="bedScrewsAdjustDialogOpen = true"
        >
          BED_SCREWS_ADJUST
        </app-btn>

        <app-btn
          v-if="printerSupportsForceMove"
          :disabled="!klippyReady || printerPrinting"
          small
          class="me-1 my-1"
          :color="forceMoveEnabled ? 'error' : undefined"
          @click="toggleForceMove"
        >
          FORCE_MOVE
        </app-btn>

        <app-btn
          v-if="hasSteppersEnabled"
          :disabled="!klippyReady || printerPrinting"
          small
          class="me-1 my-1"
          @click="sendGcode('M84')"
        >
          {{ $t('app.tool.tooltip.motors_off') }}
        </app-btn>

        <v-menu
          v-if="availableTools.length"
          left
          offset-y
          transition="slide-y-transition"
        >
          <template #activator="{ on, attrs, value }">
            <app-btn
              v-bind="attrs"
              small
              class="me-1 my-1"
              :disabled="!klippyReady || printerPrinting"
              v-on="on"
            >
              <v-icon
                small
                class="me-1"
              >
                $tools
              </v-icon>
              {{ $t('app.tool.tooltip.tools') }}
              <v-icon
                small
                class="ms-1"
                :class="{ 'rotate-180': value }"
              >
                $chevronDown
              </v-icon>
            </app-btn>
          </template>
          <v-list dense>
            <template v-for="(tool, index) of availableTools">
              <v-list-item
                v-if="tool.name !== '-'"
                :key="tool.name"
                :disabled="tool.disabled || (tool.wait && hasWait(tool.wait))"
                @click="sendGcode(tool.name, tool.wait)"
              >
                <v-list-item-icon>
                  <app-icon :loading="tool.wait && hasWait(tool.wait)">
                    {{ tool.icon || '$tools' }}
                  </app-icon>
                </v-list-item-icon>
                <v-list-item-content>
                  <v-list-item-title>
                    {{ tool.label || tool.name }}
                  </v-list-item-title>
                </v-list-item-content>
              </v-list-item>
              <v-divider
                v-else
                :key="`sep=${index}`"
              />
            </template>
          </v-list>
        </v-menu>
      </app-btn-collapse-group>
    </template>

    <toolhead />
  </collapsable-card>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import StateMixin from '@/mixins/state'
import ToolheadMixin from '@/mixins/toolhead'
import type { Macro } from '@/store/macros/types'
import type { KlippyApp } from '@/store/printer/types'
import Toolhead from './Toolhead.vue'

type Tool = {
  name: string
  label?: string
  disabled?: boolean
  wait?: string
  icon?: string
}

@Component({
  components: {
    Toolhead
  }
})
export default class ToolheadCard extends Mixins(StateMixin, ToolheadMixin) {
  @Prop({ type: Boolean })
  readonly narrow?: boolean

  get liveExtruderVelocity(): number {
    return this.$typedState.printer.printer.motion_report?.live_extruder_velocity ?? 0
  }

  get extruderMovementDirection(): number {
    return Math.sign(this.liveExtruderVelocity)
  }

  get printerSettings(): Klipper.SettingsState {
    return this.$typedGetters['printer/getPrinterSettings']
  }

  get klippyApp(): KlippyApp {
    return this.$typedGetters['printer/getKlippyApp']
  }

  get printerSupportsBedScrewsAdjust(): boolean {
    return this.printerSettings.bed_screws != null
  }

  get printerSupportsBedScrewsCalculate(): boolean {
    return this.printerSettings.screws_tilt_adjust != null
  }

  get printerSupportsBedTiltCalibrate(): boolean {
    return this.printerSettings.bed_tilt != null
  }

  get printerSupportsDeltaCalibrate(): boolean {
    return this.printerSettings.delta_calibrate != null
  }

  get printerHasEddyCurrentProbe(): boolean {
    return Object.keys(this.printerSettings).some(x => x.startsWith('probe_eddy_current '))
  }

  get printerSupportsProbeAccuracy(): boolean {
    return this.printerSupportsProbeCalibrate || this.printerHasEddyCurrentProbe
  }

  get printerSupportsProbeCalibrate(): boolean {
    return (
      this.printerSettings.probe != null ||
      this.printerSettings.bltouch != null ||
      this.printerSettings.smart_effector != null ||
      this.printerSettings.load_cell_probe != null ||
      this.printerSettings.cartographer != null ||
      // Klipper does not support PROBE_CALIBRATE for eddy current probes, but Kalico does
      (this.klippyApp.isKalico && this.printerHasEddyCurrentProbe)
    )
  }

  get printerSupportsAxisTwistCompensationCalibrate(): boolean {
    return this.printerSettings.axis_twist_compensation != null
  }

  get printerSupportsBeaconCalibrate(): boolean {
    return this.printerSettings.beacon != null
  }

  get printerSupportsCartographerCalibrate(): boolean {
    return this.printerSettings.cartographer != null
  }

  get printerSupportsCartographerAxisTwistCompensation(): boolean {
    return (
      this.printerSettings.cartographer != null &&
      this.printerSettings.axis_twist_compensation != null
    )
  }

  get printerSupportsZEndstopCalibrate(): boolean {
    return this.printerSettings.stepper_z?.position_endstop != null
  }

  get loadFilamentMacro(): Macro | undefined {
    return this.$typedGetters['macros/getMacroByName']('LOAD_FILAMENT', 'FILAMENT_LOAD', 'M701')
  }

  get unloadFilamentMacro(): Macro | undefined {
    return this.$typedGetters['macros/getMacroByName']('UNLOAD_FILAMENT', 'FILAMENT_UNLOAD', 'M702')
  }

  get cleanNozzleMacro(): Macro | undefined {
    return this.$typedGetters['macros/getMacroByName'](
      'CLEAN_NOZZLE',
      'NOZZLE_CLEAN',
      'WIPE_NOZZLE',
      'NOZZLE_WIPE',
      'G12'
    )
  }

  get parkToolheadMacro(): Macro | undefined {
    return this.$typedGetters['macros/getMacroByName']('PARK_TOOLHEAD', 'TOOLHEAD_PARK', 'G27')
  }

  get availableTools() {
    const tools: Tool[] = []

    const loadFilamentMacro = this.loadFilamentMacro

    if (loadFilamentMacro) {
      const ignoreMinExtrudeTemp = loadFilamentMacro.variables?.ignore_min_extrude_temp ?? false

      tools.push({
        name: loadFilamentMacro.name.toUpperCase(),
        label:
          loadFilamentMacro.name.toLowerCase() === 'm701'
            ? `M701 (${loadFilamentMacro.description || this.$t('app.general.label.load_filament')})`
            : undefined,
        icon: '$loadFilament',
        disabled: !(ignoreMinExtrudeTemp || this.extruderReady) || this.extruderDisconnected
      })
    }

    const unloadFilamentMacro = this.unloadFilamentMacro

    if (unloadFilamentMacro) {
      const ignoreMinExtrudeTemp = unloadFilamentMacro.variables?.ignore_min_extrude_temp ?? false

      tools.push({
        name: unloadFilamentMacro.name.toUpperCase(),
        label:
          unloadFilamentMacro.name.toLowerCase() === 'm702'
            ? `M702 (${unloadFilamentMacro.description || this.$t('app.general.label.unload_filament')})`
            : undefined,
        icon: '$unloadFilament',
        disabled: !(ignoreMinExtrudeTemp || this.extruderReady) || this.extruderDisconnected
      })
    }

    const cleanNozzleMacro = this.cleanNozzleMacro

    if (cleanNozzleMacro) {
      tools.push({
        name: cleanNozzleMacro.name.toUpperCase(),
        label:
          cleanNozzleMacro.name.toLowerCase() === 'g12'
            ? `G12 (${cleanNozzleMacro.description || this.$t('app.general.label.clean_nozzle')})`
            : undefined,
        icon: '$cleanNozzle'
      })
    }

    const parkToolheadMacro = this.parkToolheadMacro

    if (parkToolheadMacro) {
      tools.push({
        name: parkToolheadMacro.name.toUpperCase(),
        label:
          parkToolheadMacro.name.toLowerCase() === 'g27'
            ? `G27 (${parkToolheadMacro.description || this.$t('app.general.label.park_toolhead')})`
            : undefined,
        icon: '$parkToolhead',
        disabled: !this.allHomed
      })
    }

    if (tools.length > 0) {
      tools.push({
        name: '-'
      })
    }

    if (this.printerSupportsAxisTwistCompensationCalibrate) {
      tools.push({
        name: 'AXIS_TWIST_COMPENSATION_CALIBRATE',
        disabled: !this.allHomed || this.isManualProbeActive,
        wait: this.$waits.onAxisTwistCompensationCalibrate
      })
    }

    if (this.printerSupportsBeaconCalibrate) {
      tools.push({
        name: 'BEACON_AUTO_CALIBRATE',
        disabled: !this.allHomed || this.isManualProbeActive,
        wait: this.$waits.onBeaconCalibrate
      })
    }

    if (this.printerSupportsBedScrewsAdjust) {
      tools.push({
        name: 'BED_SCREWS_ADJUST',
        disabled: !this.allHomed || this.isBedScrewsAdjustActive,
        wait: this.$waits.onBedScrewsAdjust
      })
    }

    if (this.printerSupportsBedTiltCalibrate) {
      tools.push({
        name: 'BED_TILT_CALIBRATE',
        disabled: !this.allHomed || this.isManualProbeActive,
        wait: this.$waits.onBedTiltCalibrate
      })
    }

    if (this.printerSupportsCartographerCalibrate) {
      tools.push({
        name: 'CARTOGRAPHER_SCAN_CALIBRATE',
        disabled: !this.allHomed || this.isManualProbeActive,
        wait: this.$waits.onCartographerScanCalibrate
      })

      tools.push({
        name: 'CARTOGRAPHER_TOUCH_CALIBRATE',
        disabled: !this.allHomed || this.isManualProbeActive,
        wait: this.$waits.onCartographerTouchCalibrate
      })
    }

    if (this.printerSupportsCartographerAxisTwistCompensation) {
      tools.push({
        name: 'CARTOGRAPHER_AXIS_TWIST_COMPENSATION',
        disabled: !this.allHomed || this.isManualProbeActive,
        wait: this.$waits.onCartographerAxisTwistCompensation
      })
    }

    if (this.printerSupportsDeltaCalibrate) {
      tools.push({
        name: 'DELTA_CALIBRATE',
        disabled: !this.allHomed || this.isManualProbeActive,
        wait: this.$waits.onDeltaCalibrate
      })
    }

    tools.push({
      name: 'MANUAL_PROBE',
      disabled: !this.allHomed || this.isManualProbeActive,
      wait: this.$waits.onManualProbe
    })

    if (this.printerSupportsProbeAccuracy) {
      tools.push({
        name: 'PROBE_ACCURACY',
        disabled: !this.allHomed,
        wait: this.$waits.onProbeAccuracy
      })
    }

    if (this.printerSupportsProbeCalibrate) {
      tools.push({
        name: 'PROBE_CALIBRATE',
        disabled: !this.allHomed,
        wait: this.$waits.onProbeCalibrate
      })
    }

    if (this.printerSupportsQuadGantryLevel) {
      tools.push({
        name: 'QUAD_GANTRY_LEVEL',
        disabled: !this.allHomed || this.isManualProbeActive,
        wait: this.$waits.onQGL
      })
    }

    if (this.printerSupportsBedScrewsCalculate) {
      tools.push({
        name: 'SCREWS_TILT_CALCULATE',
        disabled: !this.allHomed || this.isManualProbeActive,
        wait: this.$waits.onBedScrewsCalculate
      })
    }

    if (this.printerSupportsZEndstopCalibrate) {
      tools.push({
        name: 'Z_ENDSTOP_CALIBRATE',
        disabled: !this.allHomed || this.isManualProbeActive,
        wait: this.$waits.onZEndstopCalibrate
      })
    }

    if (this.printerSupportsZTiltAdjust) {
      tools.push({
        name: 'Z_TILT_ADJUST',
        disabled: !this.allHomed || this.isManualProbeActive,
        wait: this.$waits.onZTilt
      })
    }

    return tools
  }

  get printerSupportsForceMove(): boolean {
    return (this.printerSettings.force_move?.enable_force_move ?? false) && !this.hasRoundBed
  }

  get hasSteppersEnabled(): boolean {
    return this.$typedGetters['printer/getHasSteppersEnabled']
  }

  get hasRoundBed(): boolean {
    return this.$typedGetters['printer/getHasRoundBed']
  }

  async toggleForceMove() {
    const result =
      this.forceMoveEnabled ||
      !this.$typedState.config.uiSettings.general.forceMoveToggleWarning ||
      (await this.$confirm(this.$tc('app.general.simple_form.msg.confirm_forcemove_toggle')))

    if (result) {
      this.$typedDispatch('printer/forceMoveEnabled', !this.forceMoveEnabled)
    }
  }
}
</script>
