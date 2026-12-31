<template>
  <v-row>
    <v-col
      cols="12"
      sm="6"
    >
      <app-named-slider
        :label="$t('app.general.label.speed')"
        suffix="%"
        :value="speed"
        overridable
        :reset-value="100"
        :disabled="!klippyReady"
        :loading="hasWait($waits.onSetSpeed)"
        :locked="isMobileUserAgent"
        :min="1"
        :max="200"
        @submit="handleSetSpeed"
      />
    </v-col>
    <v-col
      cols="12"
      sm="6"
    >
      <app-named-slider
        :label="$t('app.general.label.flow')"
        suffix="%"
        :value="flow"
        overridable
        :reset-value="100"
        :disabled="!klippyReady"
        :loading="hasWait($waits.onSetFlow)"
        :locked="isMobileUserAgent"
        :min="1"
        :max="200"
        @submit="handleSetFlow"
      />
    </v-col>
  </v-row>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BrowserMixin from '@/mixins/browser'
import StateMixin from '@/mixins/state'
import { gcode } from '@/util/gcode-helpers'

@Component({})
export default class SpeedAndFlowAdjust extends Mixins(StateMixin, BrowserMixin) {
  get flow() {
    return Math.round(this.$typedState.printer.printer.gcode_move.extrude_factor * 100) || 100
  }

  handleSetFlow(val: number) {
    this.sendGcode(gcode`M221 S${val}`, this.$waits.onSetFlow)
  }

  get speed() {
    return Math.round(this.$typedState.printer.printer.gcode_move.speed_factor * 100) || 100
  }

  handleSetSpeed(val: number) {
    this.sendGcode(gcode`M220 S${val}`, this.$waits.onSetSpeed)
  }
}
</script>
