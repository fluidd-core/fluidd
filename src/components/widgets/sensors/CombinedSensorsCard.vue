<template>
  <collapsable-card
    :title="$t('app.sensors.title.sensor_charts')"
    icon="$sensors"
    draggable
    layout-path="dashboard.sensor-charts-card"
  >
    <div v-if="selectedMetrics.length">
      <div class="px-3 pt-3 mb-2">
        <v-select
          :value="selectedMetricKeys"
          :items="metricItems"
          item-text="label"
          item-value="key"
          multiple
          dense
          outlined
          hide-details
          :aria-label="$t('app.sensors.label.select_metrics')"
          @change="changeMetrics"
        />
      </div>

      <div class="d-flex flex-wrap px-3 pb-2">
        <v-chip
          v-for="reading in readings"
          :key="reading.id"
          small
          outlined
          class="mr-2 mb-1"
          :class="{ 'sensor-hidden': hiddenSeries.includes(reading.id) }"
        >
          <app-color-picker
            dot
            resettable
            small
            icon="$circle"
            icon-class="mr-1"
            :title="$t('app.setting.label.sensor_color')"
            :value="reading.color"
            @input="setSensorColor(reading.sensorId, $event)"
            @reset="resetSensorColor(reading.sensorId)"
          />
          <button
            type="button"
            class="sensor-legend"
            :aria-pressed="!hiddenSeries.includes(reading.id)"
            @click="toggleSensor(reading.id)"
          >
            {{ reading.label }}: {{ reading.value }}
          </button>
        </v-chip>
      </div>

      <v-divider />

      <div
        v-if="hasData"
        class="sensor-chart"
        :style="{ height: $vuetify.breakpoint.mobile ? '180px' : '260px' }"
      >
        <e-chart
          :key="JSON.stringify(selectedMetricKeys)"
          :option="options"
          :update-options="updateOptions"
          :init-options="initOptions"
          autoresize
        />
        <div class="chart-options">
          <v-tooltip bottom>
            <template #activator="{ on, attrs }">
              <v-btn
                v-bind="attrs"
                icon
                small
                tabindex="-1"
                v-on="on"
                @click="togglePause"
              >
                <v-icon>{{ pausedData ? '$resume' : '$pause' }}</v-icon>
              </v-btn>
            </template>
            <span>{{
              pausedData ? $t('app.general.btn.resume') : $t('app.general.btn.pause')
            }}</span>
          </v-tooltip>
        </div>
      </div>
      <div
        v-else
        class="px-3 pb-3 text--secondary"
      >
        {{ $t('app.general.label.no_data') }}
      </div>
    </div>
    <div
      v-else
      class="pa-3 text--secondary"
    >
      {{ $t('app.general.label.no_data') }}
    </div>
  </collapsable-card>
</template>

<script lang="ts">
import { TinyColor } from '@ctrl/tinycolor'
import type { EChartsInitOpts, EChartsOption, LineSeriesOption, SetOptionOpts } from 'echarts'
import { Component, Prop, Vue } from 'vue-property-decorator'
import { Globals } from '@/globals'
import { ColorSet } from '@/plugins/colorSet'
import { chartBufferSource } from '@/util/chart-buffer'

type Metric = {
  key: string
  field: string
  units: string
  label: string
  sensorIds: string[]
}

type SeriesData = LineSeriesOption['data']

const MAX_METRICS = 2

// Namespace Moonraker ids so the existing Klipper color settings stay independent.
const colorKey = (id: string) => `moonraker:${id}`

@Component({})
export default class CombinedSensorsCard extends Vue {
  @Prop({ type: Boolean })
  readonly narrow?: boolean

  readonly initOptions: EChartsInitOpts = Object.freeze({ renderer: 'canvas' })
  readonly updateOptions: SetOptionOpts = Object.freeze({
    notMerge: false,
    replaceMerge: ['series', 'yAxis']
  })

  pausedData: Record<string, SeriesData> | null = null

  get sensors(): Moonraker.Sensor.Entry[] {
    return this.$typedGetters['sensors/getSensors']
  }

  get settings() {
    return this.$typedState.config.uiSettings.dashboard.sensorCharts
  }

  get hiddenSeries(): string[] {
    return this.settings.hiddenSeries
  }

  get metrics(): Metric[] {
    const metrics = new Map<string, Metric>()

    for (const sensor of this.sensors) {
      const history = chartBufferSource(this.$typedState.charts.sensors[sensor.id])
      const fields = new Set([
        ...Object.keys(sensor.values),
        ...Object.keys(history).filter(field => field !== 'date')
      ])

      for (const field of fields) {
        if (typeof sensor.values[field] !== 'number' && history[field] == null) continue
        const units =
          sensor.parameter_info?.find(parameter => parameter.name === field)?.units ?? ''
        const key = JSON.stringify([field, units])
        let metric = metrics.get(key)

        if (!metric) {
          metric = {
            key,
            field,
            units,
            label: `${this.$filters.prettyCase(field)}${units ? ` (${units})` : ''}`,
            sensorIds: []
          }
          metrics.set(key, metric)
        }

        metric.sensorIds.push(sensor.id)
      }
    }

    return [...metrics.values()].sort((a, b) => a.label.localeCompare(b.label))
  }

  get selectedMetrics(): Metric[] {
    const metrics = this.metrics
    const selected = [...new Set(this.settings.selectedMetrics)]
      .map(key => metrics.find(metric => metric.key === key))
      .filter((metric): metric is Metric => metric != null)
      .slice(0, MAX_METRICS)

    if (selected.length) return selected

    const fallback =
      metrics.find(metric => metric.field === 'power' && metric.units === 'W') ?? metrics[0]

    return fallback ? [fallback] : []
  }

  get selectedMetricKeys(): string[] {
    return this.selectedMetrics.map(metric => metric.key)
  }

  get metricItems() {
    const selected = this.selectedMetricKeys

    return this.metrics.map(metric => ({
      ...metric,
      disabled: selected.length >= MAX_METRICS && !selected.includes(metric.key)
    }))
  }

  get sensorIds(): string[] {
    return this.sensors.map(sensor => sensor.id).sort()
  }

  // Use Fluidd's ColorSet in a private palette. The golden-angle
  // hue step distributes colors and the palette grows with the sensor count.
  get defaultColors(): Record<string, string> {
    const ids = this.sensorIds
    const base = new TinyColor('#2196f3').toHsl()
    const palette = new ColorSet({
      moonraker: ids.map((_, index) =>
        new TinyColor({ ...base, h: (base.h + index * 137.508) % 360 }).toHexString()
      )
    })

    return Object.fromEntries(ids.map(id => [id, palette.next('moonraker', id)]))
  }

  colorFor(id: string): string {
    return (
      this.$typedState.config.uiSettings.dashboard.sensorColors[colorKey(id)] ??
      this.defaultColors[id] ??
      '#2196f3'
    )
  }

  setSensorColor(id: string, color: string) {
    this.$typedDispatch('config/updateSensorColor', { key: colorKey(id), color })
  }

  resetSensorColor(id: string) {
    this.$typedDispatch('config/removeSensorColor', { key: colorKey(id) })
  }

  labelFor(sensor: Moonraker.Sensor.Entry): string {
    const label = this.$filters.prettyCase(sensor.friendly_name)
    return this.sensors.filter(other => this.$filters.prettyCase(other.friendly_name) === label)
      .length > 1
      ? `${label} (${sensor.id})`
      : label
  }

  get readings() {
    const metrics = this.selectedMetrics
    const multiple = metrics.length > 1
    const readings = metrics.flatMap((metric, axisIndex) =>
      this.sensors
        .filter(sensor => metric.sensorIds.includes(sensor.id))
        .map(sensor => {
          const value = sensor.values[metric.field]
          const id = JSON.stringify([sensor.id, metric.key])
          const label = `${this.labelFor(sensor)}${multiple ? ` · ${metric.label}` : ''}`

          return {
            id,
            sensorId: sensor.id,
            label,
            metric,
            axisIndex,
            color: this.colorFor(sensor.id),
            value:
              typeof value === 'number' && Number.isFinite(value)
                ? `${value.toFixed(2)}${metric.units ? ` ${metric.units}` : ''}`
                : '--'
          }
        })
    )

    // ECharts legend selection is keyed by name, not series id.
    return readings.map(reading => ({
      ...reading,
      seriesName:
        readings.filter(other => other.label === reading.label).length > 1
          ? `${reading.label} (${reading.id})`
          : reading.label
    }))
  }

  dataFor(sensorId: string, field: string): SeriesData {
    const source = chartBufferSource(this.$typedState.charts.sensors[sensorId])
    const values = source[field]

    // Preserve each sensor's own timestamps. Copy data for the pause snapshot.
    return Array.from(source.date, (time, index) => {
      const value = values?.[index]
      return [time, value != null && Number.isFinite(value) ? value : '-']
    })
  }

  get series(): LineSeriesOption[] {
    return this.readings.map(reading => ({
      id: reading.id,
      name: reading.seriesName,
      type: 'line',
      yAxisIndex: reading.axisIndex,
      color: reading.color,
      data: this.pausedData
        ? (this.pausedData[reading.id] ?? [])
        : this.dataFor(reading.sensorId, reading.metric.field),
      dimensions: ['date', 'value'],
      encode: { x: 'date', y: 'value', tooltip: ['value'] },
      tooltip: {
        valueFormatter: value => `${value}${reading.metric.units ? ` ${reading.metric.units}` : ''}`
      },
      animation: false,
      smooth: false,
      showSymbol: false,
      connectNulls: false,
      lineStyle: { width: 1.5, type: reading.axisIndex === 0 ? 'solid' : 'dashed' },
      emphasis: { focus: 'series' }
    }))
  }

  get hasData(): boolean {
    return this.series.some(series => (series.data?.length ?? 0) > 0)
  }

  toggleSensor(id: string) {
    const value = this.hiddenSeries.includes(id)
      ? this.hiddenSeries.filter(seriesId => seriesId !== id)
      : [...this.hiddenSeries, id]

    this.$typedDispatch('config/saveByPath', {
      path: 'uiSettings.dashboard.sensorCharts.hiddenSeries',
      value,
      server: true
    })
  }

  changeMetrics(keys: string[]) {
    const value = [...new Set(keys)]
      .filter(key => this.metrics.some(metric => metric.key === key))
      .slice(0, MAX_METRICS)

    // Empty selection restores the default metric.
    this.pausedData = null
    this.$typedDispatch('config/saveByPath', {
      path: 'uiSettings.dashboard.sensorCharts.selectedMetrics',
      value,
      server: true
    })
  }

  togglePause() {
    this.pausedData = this.pausedData
      ? null
      : Object.fromEntries(this.series.map(series => [String(series.id), series.data]))
  }

  get options(): EChartsOption {
    const isDark = this.$typedState.config.uiSettings.theme.isDark
    const fontColor = isDark ? 'rgba(255,255,255,0.65)' : 'rgba(0,0,0,0.65)'
    const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'
    const compact = this.$vuetify.breakpoint.mobile || this.narrow
    const fontSize = compact ? 13 : 14
    const retention = Globals.CHART_SYSTEM_RETENTION
    const metrics = this.selectedMetrics
    const series = this.series

    return {
      animation: false,
      textStyle: { fontFamily: 'Roboto', color: fontColor },
      grid: {
        top: 38,
        left: compact ? 38 : 43,
        right: compact ? 38 : 50,
        bottom: compact ? 48 : 44
      },
      // The reading chips above the chart act as the legend.
      legend: {
        show: false,
        data: series.map(item => String(item.name)),
        selected: Object.fromEntries(
          series.map(item => [String(item.name), !this.hiddenSeries.includes(String(item.id))])
        )
      },
      tooltip: {
        trigger: 'axis',
        renderMode: 'richText',
        confine: true,
        axisPointer: { type: 'line' }
      },
      xAxis: {
        type: 'time',
        min: extent => extent.max - retention * 1000,
        max: 'dataMax',
        minInterval: 60 * 1000,
        axisLabel: {
          color: fontColor,
          fontSize,
          margin: 14,
          formatter: '{H}:{mm}',
          rotate: compact ? 45 : 0,
          hideOverlap: true
        },
        axisTick: { show: false },
        splitLine: { show: true, lineStyle: { color: gridColor } }
      },
      yAxis: metrics.map((metric, index) => ({
        type: 'value' as const,
        name: `${this.$filters.prettyCase(metric.field)}${metric.units ? ` ${metric.units}` : ''}`,
        position: index === 0 ? ('left' as const) : ('right' as const),
        nameGap: 8,
        nameTextStyle: {
          color: fontColor,
          fontSize,
          align: index === 0 ? ('left' as const) : ('right' as const)
        },
        min: (extent: { min: number; max: number }) => Math.min(0, extent.min),
        axisLabel: { color: fontColor, fontSize, margin: 8 },
        splitLine: { show: index === 0, lineStyle: { color: gridColor } }
      })),
      dataZoom: [{ type: 'inside', zoomOnMouseWheel: 'shift' }],
      series
    }
  }
}
</script>

<style lang="scss" scoped>
.sensor-chart {
  position: relative;
  width: 100%;
}

.chart-options {
  position: absolute;
  top: 0;
  right: 0;
  padding: 2px 0;
  margin-right: 16px;
  z-index: 1;
}

.sensor-hidden {
  opacity: 0.45;
}

.sensor-legend {
  color: inherit;
  cursor: pointer;
  font: inherit;
}
</style>
