<template>
  <div class="mb-2">
    <v-row
      justify="space-between"
      no-gutters
    >
      <v-col
        cols="3"
        class="pr-1"
      >
        <app-text-field
          :color="forceMoveEnabled ? 'error' : 'primary'"
          :label="`X [ ${livePosition[0].toFixed(2)} ]`"
          :rules="[$rules.required, $rules.numberValid]"
          outlined
          persistent-placeholder
          hide-details
          dense
          small
          type="number"
          :disabled="!klippyReady || (!xHomed && !xForceMove)"
          :readonly="printerPrinting"
          :value="position[0].toFixed(2)"
          @submit="moveAxisTo('X', +$event)"
        />
      </v-col>
      <v-col
        cols="3"
        class="pr-1 pl-1"
      >
        <app-text-field
          :color="forceMoveEnabled ? 'error' : 'primary'"
          :label="`Y [ ${livePosition[1].toFixed(2)} ]`"
          :rules="[$rules.required, $rules.numberValid]"
          outlined
          persistent-placeholder
          hide-details
          dense
          small
          type="number"
          :disabled="!klippyReady || (!yHomed && !yForceMove)"
          :readonly="printerPrinting"
          :value="position[1].toFixed(2)"
          @submit="moveAxisTo('Y', +$event)"
        />
      </v-col>
      <v-col
        cols="3"
        class="pr-1 pl-1"
      >
        <app-text-field
          :color="forceMoveEnabled ? 'error' : 'primary'"
          :label="`Z [ ${livePosition[2].toFixed(3)} ]`"
          :rules="[$rules.required, $rules.numberValid]"
          outlined
          persistent-placeholder
          hide-details
          dense
          small
          type="number"
          :disabled="!klippyReady || (!zHomed && !zForceMove)"
          :readonly="printerPrinting"
          :value="position[2].toFixed(3)"
          @submit="moveAxisTo('Z', +$event)"
        />
      </v-col>
      <v-col
        cols="3"
        class="pl-1"
      >
        <app-btn-toggle
          v-model="positioning"
          mandatory
          dense
          class="d-flex"
          :disabled="!klippyReady || printerPrinting"
        >
          <v-tooltip top>
            <template #activator="{ on, attrs }">
              <app-btn
                v-bind="attrs"
                class="positioning-toggle-button"
                :disabled="!klippyReady || printerPrinting"
                v-on="on"
              >
                <v-icon small> $absolutePositioning </v-icon>
              </app-btn>
            </template>
            <span>{{ $t('app.tool.tooltip.absolute_positioning') }}</span>
          </v-tooltip>
          <v-tooltip top>
            <template #activator="{ on, attrs }">
              <app-btn
                v-bind="attrs"
                class="positioning-toggle-button"
                :disabled="!klippyReady || printerPrinting"
                v-on="on"
              >
                <v-icon small> $relativePositioning </v-icon>
              </app-btn>
            </template>
            <span>{{ $t('app.tool.tooltip.relative_positioning') }}</span>
          </v-tooltip>
        </app-btn-toggle>
      </v-col>
    </v-row>
  </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import StateMixin from '@/mixins/state'
import ToolheadMixin from '@/mixins/toolhead'
import type { ToolheadAxis } from '@/store/printer/types'

const axisIndexMap: Record<ToolheadAxis, number> = {
  X: 0,
  Y: 1,
  Z: 2
}

@Component({})
export default class ToolheadPosition extends Mixins(StateMixin, ToolheadMixin) {
  get position(): Klipper.Coord {
    const { gcode_move, toolhead } = this.$typedState.printer.printer
    const useGcodeCoords: boolean = this.$typedState.config.uiSettings.general.useGcodeCoords

    return useGcodeCoords ? gcode_move.gcode_position : toolhead.position
  }

  get livePosition(): Klipper.Coord {
    return this.$typedState.printer.printer.motion_report?.live_position ?? [0, 0, 0]
  }

  get xForceMove(): boolean {
    return this.forceMoveEnabled && !this.xHasMultipleSteppers
  }

  get yForceMove(): boolean {
    return this.forceMoveEnabled && !this.yHasMultipleSteppers
  }

  get zForceMove(): boolean {
    return this.forceMoveEnabled && !this.zHasMultipleSteppers
  }

  get usesAbsolutePositioning(): boolean {
    return this.$typedState.printer.printer.gcode_move.absolute_coordinates
  }

  get positioning() {
    return this.usesAbsolutePositioning ? 0 : 1
  }

  set positioning(value: number) {
    this.sendGcode(`G9${value}`)
  }

  moveAxisTo(axis: ToolheadAxis, pos: number) {
    if (this.position[axisIndexMap[axis]] !== pos) {
      const rate = this.getAxisMoveRate(axis)

      if (this.forceMoveEnabled) {
        const accel = this.getAxisMoveAccel(axis)

        this.sendGcode(
          `FORCE_MOVE STEPPER=stepper_${axis.toLowerCase()} DISTANCE=${pos} VELOCITY=${rate} ACCEL=${accel}`
        )
      } else {
        this.sendMoveGcode({ [axis]: pos }, rate, true)
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.positioning-toggle-button {
  min-width: 20px !important;
  width: 50%;
}
</style>
