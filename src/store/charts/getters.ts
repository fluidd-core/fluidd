import type { EChartsOption, LineSeriesOption } from 'echarts'
import Vue from 'vue'
import type { GetterTree } from 'vuex'
import { Globals } from '@/globals'
import vuetify from '@/plugins/vuetify'
import { tooltipDimensionName, tooltipValue } from '@/util/chart-tooltip'
import { escapeHtml } from '@/util/html-helpers'
import type { RootState } from '../types'
import type { ChartState } from './types'

export const getters = {
  /**
   * Return the charts retention.
   */
  getChartRetention: (state, getters, rootState) => {
    const config = rootState.server.config

    return (
      config.data_store?.temperature_store_size ??
      config.server?.temperature_store_size ??
      Globals.CHART_HISTORY_RETENTION
    )
  },

  /**
   * Return base chart options given a chart type.
   */
  getBaseChartOptions:
    (state, getters, rootState) =>
    (tooltipSuffix: Record<string, string> = {}): EChartsOption => {
      // Common properties across all chart types.
      const isDark = rootState.config.uiSettings.theme.isDark
      const isMobile = vuetify.framework.breakpoint.mobile

      const fontColor = isDark ? 'rgba(255,255,255,0.65)' : 'rgba(0,0,0,0.45)'
      const fontSize = isMobile ? 13 : 14

      const lineStyle = {
        color: isDark ? '#ffffff' : '#000000',
        opacity: 0.05
      }

      const grid: EChartsOption['grid'] = {
        show: true,
        borderWidth: 1,
        borderColor: isDark ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.15)'
      }

      const tooltip: EChartsOption['tooltip'] = {
        backgroundColor: isDark ? 'rgba(15,15,15,0.75)' : 'rgba(255,255,255,0.75)',
        borderColor: isDark ? 'rgba(0,0,0,0.85)' : 'rgba(255,255,255,0.85)',
        textStyle: {
          color: fontColor,
          fontSize
        }
      }

      const theme = vuetify.framework.theme.currentTheme
      const color: EChartsOption['color'] = [
        theme.primary?.toString() ?? '',
        theme.accent?.toString() ?? '',
        theme.info?.toString() ?? ''
      ]

      return {
        color,
        grid,
        textStyle: {
          fontFamily: 'Roboto'
        },
        tooltip: {
          ...tooltip,
          show: true,
          trigger: 'axis',
          position: ['-8px', '-8px'],
          formatter: params => {
            if (!Array.isArray(params)) {
              return ''
            }

            let title = false
            let text = '<div>'
            params.forEach(param => {
              if (param == null) {
                return
              }

              const yDimension = tooltipDimensionName(param, 'y')
              const yValue = tooltipValue(param, 'y')

              const ySuffix = (yDimension && tooltipSuffix[yDimension]) || ''
              if (yDimension && param.seriesName) {
                const xValue = tooltipValue(param, 'x')

                if (!title && xValue != null) {
                  text += `
                  <span style="font-size:${fontSize}px;color:${fontColor};font-weight:400;margin-left:2px">
                    ${Vue.$filters.formatTimeWithSeconds(xValue)}
                  </span>
                  `
                  title = true
                }
                const formattedValue = yValue?.toFixed(2) ?? '-'

                text += `
                  <div style="white-space: nowrap;">
                    ${param.marker}
                    <span style="font-size:${fontSize}px;color:${fontColor};font-weight:400;margin-left:2px">
                      ${escapeHtml(Vue.$filters.prettyCase(param.seriesName))}:
                    </span>
                    <span style="float:right;margin-left:20px;font-size:${fontSize}px;color:${fontColor};font-weight:900">
                      ${formattedValue}${escapeHtml(ySuffix)}
                    </span>
                    <div style="clear: both"></div>
                  </div>
                  <div style="clear: both"></div>
                `
              }
            })
            text += '</div>'
            return text
          }
        },
        xAxis: {
          type: 'time',
          min: value => value.max - 600 * 1000,
          // min: 'dataMin',
          max: 'dataMax',
          axisLine: {
            show: false
          },
          axisTick: {
            show: false
          },
          axisLabel: {
            show: false
          },
          splitLine: {
            show: true,
            lineStyle
          },
          axisPointer: {
            lineStyle
          }
        },
        yAxis: {
          type: 'value',
          min: 0,
          max: value => Math.max(100, value.max),
          axisLabel: {
            show: false
          },
          splitLine: {
            show: true,
            lineStyle
          }
        }
      }
    },

  /**
   * Return base chart series configuration based on a type
   */
  getBaseSeries: (): LineSeriesOption => {
    return {
      type: 'line',
      smooth: true,
      animation: false,
      showSymbol: false,
      symbol: 'emptyCircle',
      areaStyle: {
        opacity: 0.3
      },
      lineStyle: {
        type: 'solid',
        width: 1.5,
        opacity: 1
      },
      emphasis: {
        lineStyle: {
          width: 1.5
        }
      }
    }
  }
} satisfies GetterTree<ChartState, RootState>
