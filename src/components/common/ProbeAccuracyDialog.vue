<template>
  <app-dialog
    v-model="probeAccuracyDialogOpen"
    :title="$t('app.tool.title.probe_accuracy')"
    max-width="500"
    @save="retry"
  >
    <v-card-text
      v-if="stats"
      class="pa-0"
    >
      <app-chart
        class="px-4 pt-4"
        :data="chartData"
        :options="chartOptions"
        height="200px"
      />

      <v-simple-table>
        <tbody>
          <tr>
            <td>{{ $t('app.tool.label.range') }}</td>
            <td class="text-right">
              <v-chip
                :color="rangeColor"
                small
                label
              >
                {{ formatValue(stats.range) }}
              </v-chip>
            </td>
          </tr>
          <tr
            v-for="item in items"
            :key="item.key"
          >
            <td>{{ $t(`app.tool.label.${item.key}`) }}</td>
            <td class="focus--text text-right">{{ formatValue(item.value) }}</td>
          </tr>
        </tbody>
      </v-simple-table>
    </v-card-text>

    <template #actions>
      <v-spacer />

      <app-btn
        color="primary"
        type="submit"
        :disabled="!klippyReady || printerPrinting || !allHomed"
        :loading="hasWait($waits.onProbeAccuracy)"
      >
        {{ $t('app.general.btn.retry') }}
      </app-btn>
    </template>
  </app-dialog>
</template>

<script lang="ts">
import type { EChartsOption } from 'echarts'
import { Component, Mixins, Watch } from 'vue-property-decorator'
import StateMixin from '@/mixins/state'
import ToolheadMixin from '@/mixins/toolhead'
import type { ChartDataSource } from '@/store/charts/types'
import { tooltipValue } from '@/util/chart-tooltip'
import decimalRound from '@/util/decimal-round'

interface ProbeAccuracyStats {
  maximum: number
  minimum: number
  range: number
  average: number
  median: number
  standardDeviation: number
}

const average = (values: number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length

@Component({})
export default class ProbeAccuracyDialog extends Mixins(StateMixin, ToolheadMixin) {
  get samples(): readonly Klipper.Coord[] | undefined {
    return this.$typedState.printer.printer.probe_accuracy?.samples
  }

  // Same statistics, and the same precision, as Klipper's PROBE_ACCURACY console output
  get stats(): ProbeAccuracyStats | undefined {
    if (!this.samples?.length) {
      return undefined
    }

    const values = this.samples.map(([, , z]) => z).sort((a, b) => a - b)
    const minimum = values[0]
    const maximum = values[values.length - 1]
    const mean = average(values)
    const middle = Math.floor(values.length / 2)
    const median =
      values.length % 2 === 1 ? values[middle] : average(values.slice(middle - 1, middle + 1))
    const variance = average(values.map(value => (value - mean) ** 2))

    return {
      maximum: decimalRound(maximum, 6),
      minimum: decimalRound(minimum, 6),
      range: decimalRound(maximum - minimum, 6),
      average: decimalRound(mean, 6),
      median: decimalRound(median, 6),
      standardDeviation: decimalRound(Math.sqrt(variance), 6)
    }
  }

  // Size in mm of a single Z step, when the kinematics have a Z stepper (deltas do not)
  get zStepDistance(): number {
    const stepper = this.$typedState.printer.printer.configfile.settings.stepper_z

    if (!stepper?.rotation_distance || !stepper.microsteps) {
      return 0
    }

    const gearing = (stepper.gear_ratio ?? []).reduce(
      (ratio, [driven, driving]) => (ratio * driven) / driving,
      1
    )

    return (
      stepper.rotation_distance /
      ((stepper.full_steps_per_rotation ?? 200) * stepper.microsteps * gearing)
    )
  }

  // Limits from Klipper's documentation: a range of one Z step or up to 0.005 mm is normal,
  // over 0.025 mm is not accurate enough
  get rangeColor(): string {
    const range = this.stats?.range ?? 0

    if (range > 0.025) {
      return 'error'
    }

    return range > Math.max(0.005, decimalRound(this.zStepDistance, 6)) ? 'warning' : 'success'
  }

  get items(): { key: string; value: number }[] {
    if (!this.stats) {
      return []
    }

    const { maximum, minimum, average, median, standardDeviation } = this.stats

    return [
      { key: 'maximum', value: maximum },
      { key: 'minimum', value: minimum },
      { key: 'average', value: average },
      { key: 'median', value: median },
      { key: 'standard_deviation', value: standardDeviation }
    ]
  }

  get chartData(): ChartDataSource {
    const samples = this.samples ?? []

    return {
      sample: samples.map((_, index) => index + 1),
      z: samples.map(([, , z]) => decimalRound(z, 6))
    }
  }

  get chartOptions(): EChartsOption {
    const isDark: boolean = this.$typedState.config.uiSettings.theme.isDark

    const fontColor = isDark ? 'rgba(255,255,255,0.65)' : 'rgba(0,0,0,0.45)'

    const splitLine = {
      show: true,
      lineStyle: {
        color: isDark ? '#ffffff' : '#000000',
        opacity: 0.05
      }
    }

    return {
      grid: {
        top: 8,
        left: 8,
        right: 8,
        bottom: 8,
        outerBoundsMode: 'same',
        outerBoundsContain: 'auto'
      },
      color: [this.$vuetify.theme.currentTheme.primary?.toString() ?? ''],
      textStyle: {
        fontFamily: 'Roboto'
      },
      tooltip: {
        trigger: 'axis',
        confine: true,
        backgroundColor: isDark ? 'rgba(15,15,15,0.75)' : 'rgba(255,255,255,0.75)',
        borderColor: isDark ? 'rgba(0,0,0,0.85)' : 'rgba(255,255,255,0.85)',
        textStyle: {
          color: fontColor
        },
        formatter: params => {
          const param = Array.isArray(params) ? params[0] : params
          const z = tooltipValue(param, 'y')

          return z != null ? `#${tooltipValue(param, 'x')}: ${this.formatValue(z)}` : ''
        }
      },
      xAxis: {
        type: 'value',
        min: 'dataMin',
        max: 'dataMax',
        minInterval: 1,
        splitLine,
        axisLabel: {
          color: fontColor
        }
      },
      yAxis: {
        type: 'value',
        scale: true,
        splitLine,
        axisLabel: {
          color: fontColor
        }
      },
      series: [
        {
          type: 'line',
          encode: { x: 'sample', y: 'z' },
          showAllSymbol: true,
          symbolSize: 6,
          animation: false
        }
      ]
    }
  }

  get showProbeAccuracyDialogAutomatically(): boolean {
    return this.$typedState.config.uiSettings.general.showProbeAccuracyDialogAutomatically
  }

  @Watch('samples')
  onSamples(value?: readonly Klipper.Coord[]) {
    if (!value?.length) {
      this.probeAccuracyDialogOpen = false
    } else if (
      this.showProbeAccuracyDialogAutomatically &&
      this.klippyReady &&
      !this.printerPrinting
    ) {
      this.probeAccuracyDialogOpen = true
    }
  }

  @Watch('probeAccuracyDialogOpen')
  onProbeAccuracyDialogOpen(value: boolean) {
    if (!value) {
      this.$typedCommit('printer/setClearProbeAccuracy')
    }
  }

  formatValue(value: number): string {
    return value.toFixed(6)
  }

  // Klipper sends no update when the new samples are identical, so the dialog must stay open
  retry() {
    this.sendGcode(
      `PROBE_ACCURACY SAMPLES=${this.samples?.length ?? 10}`,
      this.$waits.onProbeAccuracy
    )
  }
}
</script>
