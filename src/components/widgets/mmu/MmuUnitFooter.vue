<template>
  <div class="footer-row d-flex flex-row align-center px-2 pb-1">
    <div
      v-if="showFooter && showLogos"
      class="mmu-logo flex-grow-0 flex-shrink-0"
      :style="{
        width: `${logoHeight + 6}px`,
        height: `${logoHeight}px`
      }"
    >
      <inline-svg
        :src="vendorLogoUrl"
        width="100%"
        height="100%"
        @error="logoError = true"
      />
    </div>
    <div
      v-if="showLogoRule"
      class="mmu-logo-rule flex-grow-0 flex-shrink-0"
    />
    <div
      v-if="showFooter"
      class="flex-grow-1 flex-shrink-1 min-width-0 text-caption"
    >
      <div
        v-if="showName"
        class="text-truncate"
      >
        {{ unitDisplayName }}
      </div>
      <v-tooltip
        v-if="showDetails && showClimate"
        v-model="isTooltipOpen"
        :disabled="!showReport"
        top
        open-delay="500"
      >
        <template #activator="{ on, attrs }">
          <div
            class="mmu-climate text-truncate d-flex"
            v-bind="attrs"
            v-on="on"
          >
            <span
              v-if="unitClimateHumidity"
              class="d-inline-flex align-center mr-1"
            >
              <v-icon
                v-if="showClimateIcons"
                size="16"
                class="blue--text ml-n1"
                >$mmuHumidity</v-icon
              >
              {{ unitClimateHumidity }}
            </span>
            <span
              v-if="unitClimateTemp"
              class="d-inline-flex align-center mr-2"
            >
              <v-icon
                v-if="showClimateIcons"
                size="16"
                class="deep-orange--text"
                >$mmuTemp</v-icon
              >
              {{ unitClimateTemp }}
            </span>
            <span
              v-if="unitFans.length"
              class="d-inline-flex align-center mr-2"
            >
              <v-icon
                size="17"
                :class="fanRunning ? 'cyan--text' : 'text--disabled'"
                >$fan</v-icon
              >
            </span>
            <span
              v-if="unitHeaterIcon"
              class="d-inline-flex align-center ml-auto"
            >
              <v-icon
                size="17"
                class="red--text"
                >{{ unitHeaterIcon }}</v-icon
              >
              {{ unitHeaterTemp }}
            </span>
          </div>
        </template>
        <span style="white-space: pre-line">{{ reportCached }}</span>
      </v-tooltip>
    </div>
  </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import BrowserMixin from '@/mixins/browser'
import MmuMixin from '@/mixins/mmu'
import StateMixin from '@/mixins/state'
import type { Sensor } from '@/store/printer/types'

type MmuFanMode = 'off' | 'on' | 'auto'

interface MmuUnitFan {
  gate: number | null
  mode: MmuFanMode
  running: boolean
}

interface MmuUnitFanNames {
  name: string
  fan?: string
  fans?: string[]
}

const FAN_MODES: MmuFanMode[] = ['off', 'on', 'auto']

function mmuUnitFans(
  fans: Klipper.MmuFansState[] | undefined,
  unit: MmuUnitFanNames | undefined,
  speedOf: (name: string) => number | undefined
): MmuUnitFan[] {
  const status = fans?.find(entry => entry.unit === unit?.name)
  if (!status || !unit) return []

  const names = unit.fans ?? [unit.fan ?? '']

  return status.modes.flatMap((mode, index) => {
    if (mode === null || !FAN_MODES[mode]) return []

    return {
      gate: status.per_gate ? status.first_gate + index : null,
      mode: FAN_MODES[mode],
      running: (speedOf(names[index] ?? '') ?? 0) > 0
    }
  })
}

/** A drying time in minutes as "4h", "1h 30m" or "45m". */
function mmuDurationText(minutes: number | null | undefined): string {
  if (typeof minutes !== 'number' || minutes <= 0) return ''

  const total = Math.round(minutes)
  const hours = Math.floor(total / 60)
  const rest = total % 60
  if (!hours) return `${rest}m`

  return rest ? `${hours}h ${rest}m` : `${hours}h`
}

@Component
export default class MmuUnitFooter extends Mixins(BrowserMixin, StateMixin, MmuMixin) {
  @Prop({ required: false, default: 0 })
  readonly unitIndex!: number

  @Prop({ required: false, default: true })
  readonly showDetails!: boolean

  @Prop({ required: false, default: true })
  readonly showFooter!: boolean

  logoError = false
  isTooltipOpen = false
  reportCached = ''

  @Watch('unitIndex')
  onUnitChanged() {
    this.logoError = false
  }

  @Watch('isTooltipOpen')
  onTooltipOpenChanged(open: boolean) {
    if (!open) return
    this.reportCached = [
      ...this.unitReport(),
      ...(this.showPerGateReport ? [this.generatePerGateReport()] : [])
    ].join('\n')
  }

  get vendorLogo(): string {
    return this.logoError ? 'HappyHare' : this.unitDetails(this.unitIndex).vendor
  }

  get vendorLogoUrl(): string {
    return `${import.meta.env.BASE_URL}img/mmu/mmu_${this.vendorLogo}.svg`
  }

  get mmuMachineUnit() {
    return this.unitDetails(this.unitIndex)
  }

  get unitDisplayName(): string {
    return `#${this.unitIndex + 1} ${this.mmuMachineUnit.name}`
  }

  get logoHeight(): number {
    if (this.numGates <= 8) return 44
    return 40
  }

  get showName(): boolean {
    return this.$typedState.config.uiSettings.mmu.showName
  }

  get showLogos(): boolean {
    return this.$typedState.config.uiSettings.mmu.showLogos
  }

  get showLogoRule(): boolean {
    return (
      this.showFooter && this.showLogos && (this.showName || (this.showDetails && this.showClimate))
    )
  }

  get showClimate(): boolean {
    return this.$typedState.config.uiSettings.mmu.showClimate
  }

  get showClimateIcons(): boolean {
    return this.mmuMachineUnit.numGates > 2
  }

  get printerSensors(): Sensor[] {
    return this.$typedGetters['printer/getSensors']
  }

  get unitHeaterObj() {
    const heaterKey = this.resolvePerGateName(
      this.mmuMachineUnit?.filamentHeaters,
      this.mmuMachineUnit?.filamentHeater
    )
    return heaterKey ? this.$store.state.printer.printer[heaterKey] : undefined
  }

  get unitClimateSensorObj() {
    const fullname = this.resolvePerGateName(
      this.mmuMachineUnit?.environmentSensors,
      this.mmuMachineUnit?.environmentSensor
    )
    return this.lookupSensorObj(fullname)
  }

  private lookupSensorObj(fullname: string | undefined) {
    if (!fullname) return undefined
    const parts = fullname!.split(' ')
    if (parts.length !== 2) return undefined
    const name = parts[1]

    return this.printerSensors.find(s => s.name === name)
  }

  get hasPerGateClimateSensors() {
    return !!this.mmuMachineUnit?.environmentSensors
  }

  get hasPerGateHeaters() {
    return !!this.mmuMachineUnit?.filamentHeaters
  }

  get unitDryingCycle(): boolean {
    const start = this.mmuMachineUnit.firstGate
    const end = this.mmuMachineUnit.firstGate + this.mmuMachineUnit.numGates

    return this.dryingState
      .slice(start, end)
      .some(state => state === this.DRYING_STATE_ACTIVE || state === this.DRYING_STATE_QUEUED)
  }

  get unitDrying(): Klipper.MmuDryingState | null {
    return this.mmuState?.drying?.[this.unitIndex] ?? null
  }

  get unitFans(): MmuUnitFan[] {
    const unitRef = `unit_${this.unitIndex}` as Klipper.MmuUnitKey
    const printer = this.$typedState.printer.printer

    return mmuUnitFans(
      this.mmuState?.fans,
      printer.mmu_machine?.[unitRef],
      name => printer[name]?.speed
    )
  }

  get fanRunning(): boolean {
    return this.unitFans.some(fan => fan.running)
  }

  private unitReport(): string[] {
    const lines: string[] = []
    if (!this.hasPerGateClimateSensors) {
      const humidity = this.humidity(this.unitClimateSensorObj)
      const temp = this.temperature(this.unitClimateSensorObj)
      if (humidity) lines.push(`${this.$t('app.mmu.unit_status.humidity')}: ${humidity}`)
      if (temp) lines.push(`${this.$t('app.mmu.label.temperature')}: ${temp}`)
    }

    const drying = this.unitDrying
    if (!drying && !this.hasPerGateHeaters && this.unitHeaterTemp) {
      const label = this.$t(`app.mmu.label.${this.unitDryingCycle ? 'drying' : 'heater'}`)
      lines.push(`${label}: ${this.unitHeaterTemp}`)
    }

    if (drying) {
      const temp = this.formatNumber(drying.temp, '°C')
      const time = mmuDurationText(drying.time)
      const humidity = this.formatNumber(drying.humidity_target, '%')
      if (temp) lines.push(`${this.$t('app.mmu.label.drying')}: ${temp}`)
      if (time) lines.push(`${this.$t('app.mmu.unit_status.drying_time')}: ${time}`)
      if (humidity) lines.push(`${this.$t('app.mmu.unit_status.target_humidity')}: ${humidity}`)
    }

    for (const fan of this.unitFans) {
      const mode = this.$t(fan.mode === 'auto' ? 'app.mmu.label.auto' : `app.mmu.btn.${fan.mode}`)
      const state = this.$t(`app.mmu.unit_status.${fan.running ? 'fan_running' : 'fan_stopped'}`)
      const key = fan.gate === null ? 'fan' : 'gate_fan'
      lines.push(this.$t(`app.mmu.unit_status.${key}`, { gate: fan.gate, mode, state }).toString())
    }

    return lines
  }

  get showReport(): boolean {
    return this.showPerGateReport || this.unitReport().length > 0
  }

  get showPerGateReport(): boolean {
    return this.hasPerGateHeaters || this.hasPerGateClimateSensors
  }

  private generatePerGateReport(): string {
    const sensors = this.mmuMachineUnit?.environmentSensors
    const heaters = this.mmuMachineUnit?.filamentHeaters
    const isDrying = this.unitDryingCycle

    const gateLabel = this.$t('app.mmu.label.gate').toString()
    const dryingLabel = this.$t('app.mmu.label.drying').toString()
    const heaterLabel = this.$t('app.mmu.label.heater').toString()
    const queued = this.$t('app.mmu.label.drying_queued').toString()
    const complete = this.$t('app.mmu.label.drying_complete').toString()
    const cancelled = this.$t('app.mmu.label.drying_cancelled').toString()

    const lines: string[] = []
    for (let i = 0; i < this.mmuMachineUnit.numGates; i++) {
      const gate = this.mmuMachineUnit.firstGate + i
      const parts: string[] = []

      const fullname = sensors?.[i]
      const sensorObj = this.lookupSensorObj(this.stripQuotes(fullname))
      if (sensorObj) {
        const h = this.humidity(sensorObj)
        const t = this.temperature(sensorObj)
        if (h || t) parts.push([h, t].filter(Boolean).join('/'))
      }

      const heaterName = heaters?.[i]
      const heaterKey = this.stripQuotes(heaterName) ?? ''
      const heaterObj = heaterKey ? this.$store.state.printer.printer[heaterKey] : undefined
      if (heaterObj) {
        const state = this.dryingState?.[gate]
        if (isDrying) {
          if (state === this.DRYING_STATE_ACTIVE) {
            parts.push(`${dryingLabel}: ${this.target(heaterObj) ?? ''}`.trim())
          } else if (state === this.DRYING_STATE_QUEUED) parts.push(queued)
          else if (state === this.DRYING_STATE_COMPLETE) parts.push(complete)
          else if (state === this.DRYING_STATE_CANCELED || state === this.DRYING_STATE_CANCELLED) {
            parts.push(cancelled)
          } else parts.push(`${heaterLabel}: ${this.target(heaterObj) ?? ''}`.trim())
        } else {
          parts.push(`${heaterLabel}: ${this.target(heaterObj) ?? ''}`.trim())
        }
      }

      lines.push(`${gateLabel} ${gate}: ${parts.join(', ')}`)
    }

    return lines.join('\n')
  }

  private formatMetric(obj: any, key: 'humidity' | 'temperature' | 'target', suffix: string) {
    return this.formatNumber(obj?.[key], suffix)
  }

  private formatNumber(value: unknown, suffix: string) {
    return typeof value === 'number' ? `${value.toFixed(0)}${suffix}` : undefined
  }

  private humidity(obj: any) {
    return this.formatMetric(obj, 'humidity', '%')
  }

  private temperature(obj: any) {
    return this.formatMetric(obj, 'temperature', '°C')
  }

  private target(obj: any) {
    return this.formatMetric(obj, 'target', '°C')
  }

  private resolvePerGateName(perGate: string[] | undefined, single: string | undefined) {
    if (perGate) {
      const start = this.mmuMachineUnit.firstGate
      const end = start + this.mmuMachineUnit.numGates
      if (this.gate < start || this.gate >= end) return undefined
      return this.stripQuotes(perGate[this.gate - start])
    }
    return this.stripQuotes(single)
  }

  private stripQuotes(v?: string) {
    return v?.replace(/^"(.*)"$/, '$1')
  }

  get unitHeaterIcon() {
    if (this.unitDryingCycle) return '$mmuDryer'

    if (this.hasPerGateHeaters) {
      // Check all heaters on unit
      const heaters = this.mmuMachineUnit?.filamentHeaters
      for (let i = 0; i < this.mmuMachineUnit.numGates; i++) {
        const heaterName = heaters?.[i]
        const heaterKey = this.stripQuotes(heaterName) ?? ''
        const heaterObj = heaterKey ? this.$store.state.printer.printer[heaterKey] : undefined
        const raw = heaterObj?.target
        if (typeof raw === 'number' && raw > 0) return '$mmuHeater'
      }
    } else if (this.unitHeaterTemp) return '$mmuHeater'

    return undefined
  }

  get unitClimateHumidity() {
    if (this.hasPerGateClimateSensors && !this.unitClimateSensorObj) return '...'
    if (!this.unitClimateSensorObj) return undefined
    return this.formatMetric(this.unitClimateSensorObj, 'humidity', '%')
  }

  get unitClimateTemp() {
    if (this.hasPerGateClimateSensors && !this.unitClimateSensorObj) return '...'
    if (!this.unitClimateSensorObj) return undefined
    const value = this.formatMetric(this.unitClimateSensorObj, 'temperature', '°C')
    return value ? (this.hasPerGateClimateSensors ? `${value} ...` : value) : undefined
  }

  get unitHeaterTemp() {
    const dryingTemp = this.unitDrying?.temp
    if (typeof dryingTemp === 'number' && dryingTemp > 0) {
      return `${dryingTemp.toFixed(0)}°C${this.hasPerGateHeaters ? ' ...' : ''}`
    }

    if (!this.unitHeaterObj && this.gate >= 0) return undefined
    if (!this.unitHeaterObj && this.hasPerGateHeaters) return '...'
    const raw = this.unitHeaterObj?.target
    if (typeof raw !== 'number' || raw <= 0) return undefined
    const value = this.formatMetric(this.unitHeaterObj, 'target', '°C')
    return value ? (this.hasPerGateHeaters ? `${value} ...` : value) : undefined
  }
}
</script>

<style scoped>
.footer-row {
  margin-left: -16px;
  margin-right: -16px;
  background: #f0f0f0;
}

.theme--dark .footer-row {
  background: #2c2c2c;
}

.mmu-logo {
  padding: 4px 6px 4px 0px;
  fill: currentColor;
  stroke: currentColor;
  opacity: 0.7;
}

.mmu-logo-rule {
  align-self: stretch;
  width: 1px;
  margin-right: 5px;
  margin-top: 3px;
  margin-bottom: 3px;
  background: linear-gradient(
    to bottom,
    transparent,
    rgba(0, 0, 0, 0.3) 30%,
    rgba(0, 0, 0, 0.3) 70%,
    transparent
  );
}

.theme--dark .mmu-logo-rule {
  background: linear-gradient(
    to bottom,
    transparent,
    rgba(255, 255, 255, 0.3) 30%,
    rgba(255, 255, 255, 0.3) 70%,
    transparent
  );
}

/* keep an empty climate row's height when another unit shows one */
.mmu-units:has(.mmu-climate > *) .mmu-climate {
  min-height: 1.25rem;
}
</style>
