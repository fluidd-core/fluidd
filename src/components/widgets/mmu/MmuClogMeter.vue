<template>
  <svg
    ref="clogMeter"
    viewBox="0 0 140 140"
    preserveAspectRatio="xMidYMid meet"
    :class="{ 'disabled-clog': encoderDetectionMode === 0 || (!encoderEnabled && !isMmuPaused) }"
  >
    <title v-if="analogTitle">{{ analogTitle }}</title>
    <g transform="rotate(120 70 70)">
      <circle
        cx="70"
        cy="70"
        r="50"
        class="v-progress-circular__underlay"
        fill="transparent"
        stroke-width="18"
        :stroke-dasharray="circumference"
        :stroke-dashoffset="dialArc"
      />
      <circle
        ref="dialCircle"
        cx="70"
        cy="70"
        r="50"
        class="primary-color"
        fill="transparent"
        stroke-width="18"
        :stroke-dasharray="circumference"
        :stroke-dashoffset="dashOffset"
      />
    </g>
    <g :transform="`rotate(${headroomRotate} 70 70)`">
      <circle
        cx="70"
        cy="70"
        r="50"
        class="warning-color"
        fill="transparent"
        stroke-width="18"
        opacity="0.3"
        :stroke-dasharray="circumference"
        :stroke-dashoffset="headroomArc"
      />
    </g>

    <line
      :x1="x1MinHeadroom"
      :y1="y1MinHeadroom"
      x2="70"
      y2="70"
      :class="{ 'warning-color': headroomWarning, 'primary-color': !headroomWarning }"
      stroke-width="4"
      stroke-dashoffset="0"
      stroke-dasharray="23,63"
    />
    <line
      :x1="x1Start"
      :y1="y1Start"
      x2="70"
      y2="70"
      stroke="white"
      stroke-width="2"
      stroke-dashoffset="0"
      stroke-dasharray="22,63"
    />
    <line
      :x1="x1End"
      :y1="y1End"
      x2="70"
      y2="70"
      class="warning-color"
      stroke-width="2"
      stroke-dashoffset="0"
      stroke-dasharray="22,63"
    />

    <text
      x="70"
      y="64"
      text-anchor="middle"
      class="small-text-color"
      font-size="12px"
    >
      {{ headingText }}
    </text>
    <text
      x="70"
      y="79"
      text-anchor="middle"
      class="small-text-color"
      font-size="14px"
      font-weight="bold"
    >
      {{ stateText }}
    </text>
    <text
      v-if="encoderDetectionMode !== 0"
      x="70"
      y="122"
      text-anchor="middle"
      class="small-text-color"
      font-size="12px"
    >
      {{ detectionModeText }}
    </text>
    <text
      x="32"
      y="139"
      text-anchor="end"
      class="small-text-color"
      font-size="12px"
    >
      {{ encoderDetectionLength }}
    </text>
    <text
      x="106"
      y="139"
      class="small-text-color"
      font-size="12px"
    >
      0mm
    </text>
  </svg>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Ref, Watch } from 'vue-property-decorator'
import MmuMixin from '@/mixins/mmu'
import StateMixin from '@/mixins/state'

@Component({})
export default class MmuClogMeter extends Mixins(StateMixin, MmuMixin) {
  @Prop({ default: 1 })
  readonly rotationTime!: number

  @Ref('dialCircle')
  readonly dialCircle!: SVGElement

  readonly circumference = 2 * Math.PI * 50
  readonly dialArc = this.circumference * (60 / 360)
  readonly x1Start = 70 + 63 * Math.cos((120 * Math.PI) / 180)
  readonly y1Start = 70 + 63 * Math.sin((120 * Math.PI) / 180)
  readonly x1End = 70 + 63 * Math.cos((60 * Math.PI) / 180)
  readonly y1End = 70 + 63 * Math.sin((60 * Math.PI) / 180)

  get headroom(): number {
    return this.mmuState?.encoder?.headroom ?? 0
  }

  get headroomMin(): number {
    return this.mmuState?.encoder?.min_headroom ?? 0
  }

  get headroomWarning(): boolean {
    return this.headroomMin < this.encoderDesiredHeadroom
  }

  get headroomArc(): number {
    if (this.encoderDetectionLength === 0) return this.circumference

    return (
      this.circumference *
      (1 - (this.encoderDesiredHeadroom / this.encoderDetectionLength) * (300 / 360))
    )
  }

  get headroomRotate(): number {
    if (this.encoderDetectionLength === 0) return 120

    return 420 - (this.encoderDesiredHeadroom / this.encoderDetectionLength) * 300
  }

  get clogPercent(): number {
    return this.calcClogPercent(this.headroom)
  }

  get minHeadroomAngle(): number {
    return this.calcClogPercent(this.headroomMin) * 3
  }

  get x1MinHeadroom(): number {
    return 70 + 64 * Math.cos(((120 + this.minHeadroomAngle) * Math.PI) / 180)
  }

  get y1MinHeadroom(): number {
    return 70 + 64 * Math.sin(((120 + this.minHeadroomAngle) * Math.PI) / 180)
  }

  get dashOffset(): number {
    return this.circumference * ((100 - (this.clogPercent * 300) / 360) / 100)
  }

  get detectionModeText(): string {
    const key = this.encoderDetectionMode === 2 ? 'auto' : 'static'

    return this.$t(`app.mmu.label.${key}`).toString()
  }

  get headingText(): string {
    const key = this.encoderEnabled ? 'flowrate' : 'flowguard'

    return this.$t(`app.mmu.label.${key}`).toString()
  }

  get stateText(): string {
    if (this.encoderEnabled) return `${this.encoderFlowRate}%`

    return this.$t('app.mmu.btn.off').toString().toUpperCase()
  }

  get analogTitle(): string {
    const analog = this.mmuState?.encoder?.analog?.value
    if (typeof analog !== 'number') return ''

    return this.$t('app.mmu.tooltip.encoder_analog', {
      value: analog.toFixed(2)
    }).toString()
  }

  private calcClogPercent(value: number): number {
    const length = this.encoderDetectionLength
    if (length === 0) return 100

    return (Math.min(Math.max(0, length - value), length) / length) * 100
  }

  @Watch('dashOffset', { immediate: true })
  onDashOffsetChanged(newValue: number) {
    if (!this.dialCircle) return

    const currentOffset =
      parseFloat(getComputedStyle(this.dialCircle).strokeDashoffset) || this.circumference
    const difference = Math.abs(currentOffset - newValue)
    const duration = (difference / this.circumference) * this.rotationTime
    this.dialCircle.style.transition = `stroke-dashoffset ${duration}s ease-out`
  }
}
</script>

<style scoped>
.disabled-clog {
  opacity: 0.5;
}
.primary-color {
  stroke: var(--v-primary-lighten1, #2ca9bc);
}
.warning-color {
  stroke: var(--v-error-base, #ff0000);
}
.small-text-color {
  fill: var(--v-primary-lighten1, #2ca9bc);
}
</style>
