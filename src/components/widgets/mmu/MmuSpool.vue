<template>
  <svg
    ref="mmuSpoolSvg"
    viewBox="0 0 248 500"
    preserveAspectRatio="xMidYMid meet"
  >
    <defs>
      <path
        id="oval"
        d="M0-63c35 0 63 28 63 63S35 63 0 63-63 35-63 0s28-63 63-63"
        vector-effect="non-scaling-stroke"
      />
      <path
        id="center"
        d="M0-63c35 0 63 28 63 63S35 63 0 63h-624V-63z"
        vector-effect="non-scaling-stroke"
      />
      <path
        id="espool"
        d="M89.561 35.5 60.333 15.734a.999.999 0 0 0-1.56.828v7.987c-12.038.262-26.306 5.201-37.501 13.023C7.554 47.155 0 59.894 0 73.438a1.001 1.001 0 0 0 1.911.412c7.823-17.312 26.952-26.183 56.861-26.376v8.62a.999.999 0 0 0 1.56.828L89.56 37.156c.275-.185.44-.495.44-.827s-.165-.643-.439-.829"
        stroke-width="3"
        stroke="#CCCCCC"
        fill="#808080"
        opacity="0.7"
      />
    </defs>

    <filter
      id="blur_wheel2"
      width="1.3"
      height="1.16"
    >
      <feGaussianBlur
        in="SourceAlpha"
        stdDeviation="3"
      />
      <feOffset
        dx="18"
        dy="0"
        result="oBlur"
      />
      <feFlood
        flood-color="#000"
        flood-opacity=".67"
      />
      <feComposite
        in2="oBlur"
        operator="in"
      />
      <feMerge>
        <feMergeNode />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
    <g transform="matrix(0.59,0,0,3.95,197,250)">
      <use
        href="#oval"
        style="filter: url(#blur_wheel2)"
        :fill="spoolWheelColor"
      />
      <use
        href="#oval"
        transform="scale(0.41)"
        style="filter: url(#blur_wheel2)"
        :fill="spoolWheelColor"
      />
      <use
        href="#center"
        transform="scale(0.41)"
        :fill="spoolWheelColor"
      />
    </g>
    <path
      v-if="filamentAmount !== 0 || spoolStatus !== GATE_EMPTY"
      ref="filament"
      d="M0-63c35 0 63 28 63 63S35 63 0 63h-424V-63z"
      vector-effect="non-scaling-stroke"
      :fill="filamentColor"
      :transform="
        'matrix(' + computedScale(0.28, 0.4) + ',0,0,' + computedScale(1.65, 3.5) + ',197,250)'
      "
    />
    <g transform="matrix(0.59,0,0,3.95,37,250)">
      <use
        href="#oval"
        style="filter: url(#blur_wheel2)"
        :fill="spoolWheelColor"
      />
      <use
        href="#oval"
        transform="scale(0.41)"
        style="fill: #111111"
      />
    </g>

    <g v-if="!editGateMap">
      <text
        v-if="filamentAmount > 0"
        x="152"
        y="270"
        text-anchor="middle"
        font-weight="bold"
        font-size="56px"
        :fill="contrastColor"
      >
        {{ filamentAmount }}%
      </text>
      <text
        v-else-if="filamentAmount === 0 && spoolStatus !== GATE_EMPTY"
        x="140"
        y="310"
        text-anchor="middle"
        font-weight="bold"
        font-size="160px"
        style="
          fill: red;
          stroke: #111111;
          stroke-width: 4;
          stroke-linecap: round;
          stroke-linejoin: round;
        "
      >
        !
      </text>
      <path
        v-if="hasRfid"
        :d="nfcTagIcon"
        transform="translate(116,330) scale(3)"
        :fill="contrastColor"
      />
      <use
        v-if="isEspoolerRewind"
        href="#espool"
        transform="translate(225,0) rotate(90) scale(2,2)"
      />
      <use
        v-if="isEspoolerAssist"
        href="#espool"
        transform="translate(225,480) rotate(270) scale(2,-2)"
      />
    </g>
  </svg>
</template>

<script lang="ts">
import { TinyColor } from '@ctrl/tinycolor'
import Component from 'vue-class-component'
import { Mixins, Prop, Ref } from 'vue-property-decorator'
import { Icons } from '@/globals'
import MmuMixin, { mmuGateWeight, mmuGateWeightPercent } from '@/mixins/mmu'
import StateMixin from '@/mixins/state'
import type { MmuGateDetails } from '@/types'

@Component({})
export default class MmuSpool extends Mixins(StateMixin, MmuMixin) {
  @Prop({ required: true, default: -1 })
  readonly gateIndex!: number

  @Prop({ required: false, default: '#AD8762' })
  readonly spoolWheelColor!: string

  @Prop({ required: false, default: null })
  readonly editGateMap!: MmuGateDetails[] | null

  @Prop({ required: false, default: -1 })
  readonly editGateSelected!: number

  @Ref('filament')
  readonly filamentRef!: Element

  readonly nfcTagIcon = Icons.mmuNfcTag

  get details(): MmuGateDetails {
    if (this.editGateMap) return this.editGateMap[this.gateIndex]
    return this.gateDetails(this.gateIndex)
  }

  get showUnavailableSpoolColor(): boolean {
    return this.$typedState.config.uiSettings.mmu.showUnavailableSpoolColor
  }

  get spoolStatus(): number {
    if (this.gateIndex === this.TOOL_GATE_BYPASS) {
      if (this.gate === this.gateIndex && this.filamentPos === this.FILAMENT_POS_LOADED) {
        return this.GATE_AVAILABLE
      }
      return this.GATE_EMPTY
    }
    return this.details.status
  }

  get filamentAmount(): number {
    if (this.editGateMap) return 100
    if (
      this.spoolStatus === this.GATE_EMPTY &&
      !(this.showUnavailableSpoolColor && this.details.color !== this.NO_FILAMENT_COLOR)
    ) {
      return 0
    }

    const spool = this.spoolmanSupport === 'off' ? null : this.spoolmanSpool(this.details.spoolId)

    return mmuGateWeightPercent(
      mmuGateWeight(
        spool ?? null,
        this.mmuState?.gate_remaining_weight?.[this.gateIndex],
        this.mmuState?.gate_initial_weight?.[this.gateIndex]
      )
    )
  }

  get hasRfid(): boolean {
    return (
      this.spoolStatus !== this.GATE_EMPTY && !!this.mmuState?.gate_spool_rfid?.[this.gateIndex]
    )
  }

  get filamentColor(): string {
    return this.details.color
  }

  computedScale(start: number, end: number) {
    if (this.editGateMap || this.filamentAmount < 0) return end
    return start + (end - start) * (this.filamentAmount / 100)
  }

  get contrastColor(): string {
    return new TinyColor(this.filamentColor).getLuminance() > 0.5 ? 'black' : 'white'
  }

  get isEspoolerRewind(): boolean {
    const espooler = this.getEspoolerForGate(this.gateIndex)

    return espooler === this.ESPOOLER_REWIND
  }

  get isEspoolerAssist(): boolean {
    const espooler = this.getEspoolerForGate(this.gateIndex)

    return espooler === this.ESPOOLER_ASSIST
  }

  getEspoolerForGate(gateIndex: number): string | undefined {
    const espoolers = this.mmuState?.espooler

    if (espoolers) {
      return espoolers[gateIndex]
    }
    // Legacy Happy Hare (selected gate only)
    if (gateIndex === this.mmuState?.gate) {
      return this.mmuState?.espooler_active
    }

    return undefined
  }
}
</script>
