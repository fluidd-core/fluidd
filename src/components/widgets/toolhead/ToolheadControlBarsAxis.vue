<template>
  <v-row
    no-gutters
    class="mb-2"
  >
    <v-col>
      <app-up-down-btn-group
        :values="values"
        color="primary"
        :disabled="!klippyReady || printerPrinting || !homed"
        class="d-flex"
        @click="moveBy($event)"
      >
        <app-btn
          :color="!homed ? 'primary' : undefined"
          :disabled="!klippyReady || printerPrinting"
          :loading="hasWait(wait)"
          class="flex-grow-1"
          @click="home"
        >
          <v-icon
            small-icon
            class="mr-1"
          >
            $home
          </v-icon>
          {{ axis }}
        </app-btn>
      </app-up-down-btn-group>
    </v-col>
  </v-row>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import StateMixin from '@/mixins/state'
import ToolheadMixin from '@/mixins/toolhead'
import type { ToolheadAxis } from '@/store/printer/types'

@Component({})
export default class ToolheadControlBarsAxis extends Mixins(StateMixin, ToolheadMixin) {
  @Prop({ type: String })
  readonly axis!: ToolheadAxis

  get values(): number[] {
    return this.axis === 'Z'
      ? this.$typedState.config.uiSettings.general.toolheadZMoveDistances
      : this.$typedState.config.uiSettings.general.toolheadXYMoveDistances
  }

  get homed(): boolean {
    switch (this.axis) {
      case 'X':
        return this.xHomed
      case 'Y':
        return this.yHomed
      case 'Z':
        return this.zHomed
    }
  }

  get wait(): string {
    switch (this.axis) {
      case 'X':
        return this.$waits.onHomeX
      case 'Y':
        return this.$waits.onHomeY
      case 'Z':
        return this.$waits.onHomeZ
    }
  }

  // Unlike the other controls, bars ignore the axis inversion settings
  moveBy(distance: number) {
    this.sendMoveGcode(
      {
        [this.axis]: distance
      },
      this.getAxisMoveRate(this.axis)
    )
  }

  home() {
    this.sendGcode(`G28 ${this.axis}`, this.wait)
  }
}
</script>
