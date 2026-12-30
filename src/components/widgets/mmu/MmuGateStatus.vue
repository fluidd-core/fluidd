<template>
  <svg
    ref="mmuGateStatusSvg"
    viewBox="0 0 120 70"
    xml:space="preserve"
    preserveAspectRatio="xMidYMid meet"
    overflow="visible"
  >
    <rect
      x="15"
      y="14"
      width="90"
      height="45"
      rx="14"
      ry="14"
      stroke-width="5"
      :stroke="statusColor"
      :fill="selectedColor"
    />
    <text
      v-if="gateIndex >= 0"
      x="60"
      y="49"
      text-anchor="middle"
      font-weight="bold"
      font-size="35px"
      :fill="fontColor"
>
      {{ gateIndex }}
    </text>
    <text
      v-if="gateIndex === TOOL_GATE_BYPASS"
      x="60"
      y="44.5"
      text-anchor="middle"
      font-weight="bold"
      font-size="22px"
      :fill="fontColor"
>
      {{ $t('app.mmu.label.bypass') }}
    </text>
    <g v-if="toolLabel">
      <rect
        x="-2.5"
        y="4"
        :width="toolWidth"
        height="28"
        rx="14"
        :fill="toolFill"
      />
      <text
        :x="toolWidth / 2 - 2.5"
        y="26"
        text-anchor="middle"
        font-weight="600"
        font-size="22.5px"
        :fill="toolColor"
>
        {{ toolLabel }}
      </text>
    </g>
  </svg>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins, Prop } from 'vue-property-decorator'
import MmuMixin from '@/mixins/mmu'
import StateMixin from '@/mixins/state'
import type { MmuGateDetails } from '@/types'

@Component({})
export default class MmuGateStatus extends Mixins(StateMixin, MmuMixin) {
  @Prop({ required: true })
  readonly gateIndex!: number

  @Prop({ required: false, default: null })
  readonly editGateMap!: MmuGateDetails[] | null

  @Prop({ required: false, default: -1 })
  readonly editGateSelected!: number

  get statusColor(): string {
    if (this.gateIndex < 0) return 'none'

    let status = this.gateStatus[this.gateIndex]
    if (this.editGateMap) status = this.editGateMap[this.gateIndex].status

    if (status >= 1) {
      return 'green'
    } else if (status === 0) {
      return '#808080'
    }
    return 'orange' // Unknown
  }

  get selectedColor(): string {
    if (this.editGateMap) return 'none'

    if (this.gate === this.gateIndex) {
      return 'limegreen'
    } else {
      return 'none'
    }
  }

  get showToolNumber(): boolean {
    return this.$typedState.config.uiSettings.mmu.showToolNumber
  }

  get toolLabel(): string {
    const tool = this.ttgMap.indexOf(this.gateIndex)
    if (!this.showToolNumber || tool < 0) return ''

    return `T${tool}${this.ttgMap.lastIndexOf(this.gateIndex) > tool ? '+' : ''}`
  }

  get toolWidth(): number {
    return this.toolLabel.length * 13.5 + 14
  }

  get toolFill(): string {
    return this.$vuetify.theme.dark ? '#1e1e1e' : '#a8a8a8'
  }

  get toolColor(): string {
    return this.$vuetify.theme.dark ? '#a0a0a0' : '#303030'
  }

  get fontColor(): string {
    if (!this.editGateMap && this.gateIndex === this.gate) return '#000000'
    if (this.$vuetify.theme.dark) return '#c0c0c0'
    return '#808080'
  }
}
</script>
