<template>
  <svg
    ref="flowguardMeter"
    viewBox="0 0 140 140"
    preserveAspectRatio="xMidYMid meet"
    :class="svgClasses"
  >
    <title v-if="meterTitle">{{ meterTitle }}</title>
    <g transform="rotate(120 70 70)">
      <circle
        cx="70"
        cy="70"
        r="50"
        class="v-progress-circular__underlay"
        fill="transparent"
        stroke-width="18"
        :stroke-dasharray="CIRCUMFERENCE"
        :stroke-dashoffset="DIAL_ARC"
      />
    </g>
    <g transform="rotate(270 70 70)">
      <circle
        ref="dialCircle"
        cx="70"
        cy="70"
        r="50"
        class="primary-color"
        fill="transparent"
        stroke-width="18"
        :stroke-dasharray="CIRCUMFERENCE"
        :stroke-dashoffset="meterDashOffset"
      />
    </g>
    <g transform="rotate(60 70 70)">
      <circle
        cx="70"
        cy="70"
        r="50"
        class="warning-color"
        fill="transparent"
        stroke-width="18"
        opacity="0.3"
        :stroke-dasharray="CIRCUMFERENCE"
        :stroke-dashoffset="clogHeadroomDashOffset"
      />
    </g>
    <g transform="rotate(120 70 70)">
      <circle
        cx="70"
        cy="70"
        r="50"
        class="warning-color"
        fill="transparent"
        stroke-width="18"
        opacity="0.3"
        :stroke-dasharray="CIRCUMFERENCE"
        :stroke-dashoffset="tangleHeadroomDashOffset"
      />
    </g>
    <line
      :x1="x1MaxClog"
      :y1="y1MaxClog"
      x2="70"
      y2="70"
      style="opacity: 0.6"
      :class="maxClogLineClasses"
      stroke-width="2"
      stroke-dashoffset="0"
      stroke-dasharray="18,63"
    />
    <line
      :x1="x1MaxTangle"
      :y1="y1MaxTangle"
      x2="70"
      y2="70"
      style="opacity: 0.6"
      :class="maxTangleLineClasses"
      stroke-width="2"
      stroke-dashoffset="0"
      stroke-dasharray="18,63"
    />
    <line
      :x1="X1_TANGLE"
      :y1="Y1_TANGLE"
      x2="70"
      y2="70"
      class="warning-color"
      stroke-width="2"
      stroke-dashoffset="0"
      stroke-dasharray="22,63"
    />
    <line
      :x1="X1_CLOG"
      :y1="Y1_CLOG"
      x2="70"
      y2="70"
      class="warning-color"
      stroke-width="2"
      stroke-dashoffset="0"
      stroke-dasharray="22,63"
    />
    <line
      :x1="X1_ZERO"
      :y1="Y1_ZERO"
      x2="70"
      y2="70"
      stroke="white"
      stroke-width="2"
      stroke-dashoffset="0"
      stroke-dasharray="18,63"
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
      :class="stateTextClass"
      font-size="14px"
      font-weight="bold"
    >
      {{ stateText }}
    </text>
    <template v-if="tanglePreventionActive">
      <text
        x="70"
        y="93"
        text-anchor="middle"
        class="small-text-color"
        font-size="8px"
      >
        {{ $t('app.mmu.label.tangle_prevention').toString().toUpperCase() }}
      </text>
      <text
        x="70"
        y="101"
        text-anchor="middle"
        class="small-text-color"
        font-size="8px"
        :font-weight="tanglePreventionBoosted ? 'bold' : 'normal'"
      >
        {{ tanglePreventionText }}
      </text>
    </template>
    <text
      x="58"
      y="139"
      text-anchor="end"
      class="small-text-color"
      font-size="12px"
    >
      {{ $t('app.mmu.label.tangle') }}
    </text>
    <text
      x="86"
      y="139"
      class="small-text-color"
      font-size="12px"
    >
      {{ $t('app.mmu.label.clog') }}
    </text>
  </svg>
</template>

<script lang="ts">
import { Component, Mixins, Ref, Watch } from 'vue-property-decorator'
import MmuMixin from '@/mixins/mmu'
import StateMixin from '@/mixins/state'
import decimalRound from '@/util/decimal-round'

@Component
export default class MmuFlowguardMeter extends Mixins(StateMixin, MmuMixin) {
  @Ref('dialCircle')
  dialCircle!: SVGCircleElement

  ROTATION_TIME = 1
  CIRCUMFERENCE = 2 * Math.PI * 50
  DIAL_ARC = this.CIRCUMFERENCE * (60 / 360)
  X1_TANGLE = 70 + 63 * Math.cos((120 * Math.PI) / 180)
  Y1_TANGLE = 70 + 63 * Math.sin((120 * Math.PI) / 180)
  X1_CLOG = 70 + 63 * Math.cos((60 * Math.PI) / 180)
  Y1_CLOG = 70 + 63 * Math.sin((60 * Math.PI) / 180)
  X1_ZERO = 70 + 59 * Math.cos((270 * Math.PI) / 180)
  Y1_ZERO = 70 + 59 * Math.sin((270 * Math.PI) / 180)
  DANGER = 0.8

  get flowguardEnabled(): boolean {
    return !!this.mmuState?.flowguard?.enabled
  }

  get flowguardActive(): boolean {
    return this.mmuState?.flowguard?.active ?? false
  }

  get flowguardTrigger(): string {
    return (this.mmuState?.flowguard?.trigger ?? '').toUpperCase()
  }

  get flowguardIdle(): boolean {
    return !this.flowguardActive && !this.flowguardTrigger
  }

  get showFlowrate(): boolean {
    return this.flowguardActive && !this.flowguardTrigger && this.hasFilamentProportionalSensor
  }

  get headingText(): string {
    const key = this.showFlowrate ? 'flowrate' : 'flowguard'

    return this.$t(`app.mmu.label.${key}`).toString()
  }

  get stateTextClass(): string {
    return this.flowguardTrigger ? 'small-text-warning' : 'small-text-color'
  }

  get stateText(): string {
    if (this.flowguardTrigger) return this.flowguardTrigger
    if (this.showFlowrate) return `${Math.round(this.mmuState?.sync_feedback_flow_rate ?? 100.0)}%`

    const key = this.flowguardActive ? 'app.mmu.label.active' : 'app.mmu.btn.off'

    return this.$t(key).toString().toUpperCase()
  }

  get tanglePreventionActive(): boolean {
    return this.mmuState?.tangle_prevention?.active ?? false
  }

  get tanglePreventionBoosted(): boolean {
    return this.mmuState?.tangle_prevention?.boosted ?? false
  }

  get tanglePreventionText(): string {
    const key = this.tanglePreventionBoosted
      ? 'app.mmu.label.tangle_prevention_boosted'
      : 'app.mmu.btn.on'

    return this.$t(key).toString().toUpperCase()
  }

  get meterTitle(): string {
    const lines: string[] = []
    const percent = (value: number) => `${decimalRound(value, 1)}%`

    const modes = ['drive_gear', 'drive_gear_extruder', 'drive_extruder', 'drive_synced']
    const mode = modes[this.mmuState?.sync_mode ?? -1]
    if (mode) lines.push(this.$t(`app.mmu.tooltip.${mode}`).toString())

    if (this.hasFilamentProportionalSensor) {
      const correction = this.mmuState?.sync_feedback_rd_correction
      if (typeof correction === 'number') {
        lines.push(
          this.$t('app.mmu.tooltip.rd_correction', {
            value: percent(correction)
          }).toString()
        )
      }

      const calibrated = this.mmuState?.sync_feedback_flow_rate_calibrated
      if (typeof calibrated === 'number') {
        lines.push(
          this.$t('app.mmu.tooltip.flow_rate_calibrated', {
            value: percent(calibrated)
          }).toString()
        )
      }
    }

    return lines.join('\n')
  }

  get maxClog(): number {
    return Math.abs(this.mmuState?.flowguard?.max_clog ?? 0.0)
  }

  get maxTangle(): number {
    return -Math.abs(this.mmuState?.flowguard?.max_tangle ?? 0.0)
  }

  get flowguardLevel(): number {
    return this.mmuState?.flowguard?.level ?? 0.0
  }

  get svgClasses(): Record<string, boolean> {
    return {
      'disabled-flowguard': !this.flowguardEnabled || (this.flowguardIdle && !this.isMmuPaused)
    }
  }

  get clogWarning(): boolean {
    return Math.abs(this.maxClog) > this.DANGER
  }

  get maxClogLineClasses(): Record<string, boolean> {
    return {
      'warning-color': this.clogWarning,
      'primary-color': !this.clogWarning
    }
  }

  get clogHeadroomDashOffset(): number {
    return this.CIRCUMFERENCE * (1 + (1 - this.DANGER) * (150 / 360))
  }

  get tangleWarning(): boolean {
    return Math.abs(this.maxTangle) > this.DANGER
  }

  get maxTangleLineClasses(): Record<string, boolean> {
    return {
      'warning-color': this.tangleWarning,
      'primary-color': !this.tangleWarning
    }
  }

  get tangleHeadroomDashOffset(): number {
    return this.CIRCUMFERENCE * (1 - (1 - this.DANGER) * (150 / 360))
  }

  get flowguardPercent(): number {
    return Math.max(Math.min(1, this.flowguardLevel), -1) * 100
  }

  get meterDashOffset(): number {
    return this.CIRCUMFERENCE * ((100 - (this.flowguardPercent * 150) / 360) / 100)
  }

  get maxClogAngle(): number {
    return this.maxClog * 150 + 150
  }

  get x1MaxClog(): number {
    return this.calcX1(this.maxClogAngle)
  }

  get y1MaxClog(): number {
    return this.calcY1(this.maxClogAngle)
  }

  get maxTangleAngle(): number {
    return this.maxTangle * 150 + 150
  }

  get x1MaxTangle(): number {
    return this.calcX1(this.maxTangleAngle)
  }

  get y1MaxTangle(): number {
    return this.calcY1(this.maxTangleAngle)
  }

  private calcX1(angle: number): number {
    return 70 + 59 * Math.cos(((120 + angle) * Math.PI) / 180)
  }

  private calcY1(angle: number): number {
    return 70 + 59 * Math.sin(((120 + angle) * Math.PI) / 180)
  }

  @Watch('meterDashOffset', { immediate: true })
  onDashOffsetChanged(newValue: number) {
    if (!this.dialCircle) return

    const currentOffset =
      parseFloat(getComputedStyle(this.dialCircle).strokeDashoffset) || this.CIRCUMFERENCE
    const difference = Math.abs(currentOffset - newValue)
    const duration = (difference / this.CIRCUMFERENCE) * this.ROTATION_TIME
    this.dialCircle.style.transition = `stroke-dashoffset ${duration}s ease-out`
  }
}
</script>

<style scoped>
.disabled-flowguard {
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
.small-text-warning {
  fill: var(--v-error-base, #ff0000);
}
</style>
