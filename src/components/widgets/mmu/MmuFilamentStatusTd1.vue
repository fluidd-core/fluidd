<template>
  <g
    v-if="scanner"
    class="td1-scanner"
    :opacity="scanner.mode === 'disabled' ? 0.45 : 1"
    @click="openMenu"
  >
    <g
      ref="housing"
      :transform="`translate(250 ${yPosition}) scale(1.25) translate(-250 ${-yPosition})`"
    >
      <rect
        x="236"
        :y="yPosition - 9"
        width="28"
        height="18"
        rx="4"
        class="td1-housing"
      />
      <circle
        cx="250"
        :cy="yPosition"
        :r="LENS + 1"
        class="td1-housing-fill"
      />
      <circle
        v-if="scanner.color"
        cx="250"
        :cy="yPosition"
        :r="LENS_RADIUS"
        stroke="none"
        :fill="`#${scanner.color}`"
      />
      <template v-else>
        <circle
          cx="250"
          :cy="yPosition"
          :r="LENS_RADIUS"
          class="td1-lens-empty"
        />
        <path
          :d="noReadingPath"
          class="td1-no-reading"
        />
      </template>
      <circle
        v-for="segment in LENS_RING"
        :key="`segment::${segment.turn}`"
        cx="250"
        :cy="yPosition"
        :r="LENS"
        fill="none"
        :stroke="segment.shade"
        stroke-width="2"
        :stroke-dasharray="`${SEGMENT} 99`"
        :transform="`rotate(${segment.turn} 250 ${yPosition})`"
      />
    </g>
    <text
      :x="LABEL_X"
      :y="labelY"
      font-size="12px"
      text-anchor="end"
    >
      {{ $t('app.mmu.td1.title') }}
    </text>
    <text
      v-if="scanner.td !== null"
      :x="LABEL_X"
      :y="labelY + 12"
      font-size="11px"
      text-anchor="end"
      class="td1-value"
    >
      {{ scanner.td.toFixed(2) }}
    </text>
    <foreignObject
      width="1"
      height="1"
      class="td1-overlay"
    >
      <v-tooltip
        v-if="housing"
        :activator="housing"
        :disabled="showMenu"
        :open-delay="500"
        content-class="text-pre-line"
        top
      >
        {{ tooltip }}
      </v-tooltip>
      <v-menu
        v-model="showMenu"
        transition="slide-y-transition"
        :position-x="menuX"
        :position-y="menuY"
        absolute
        offset-y
      >
        <v-list dense>
          <v-subheader class="td1-subheader d-block text-subtitle-2 text-center mb-0 pb-2">
            {{ $t('app.mmu.td1.title') }}
          </v-subheader>
          <v-divider class="mb-2" />
          <v-list-item
            v-for="item in menuItems"
            :key="`item::${item.action}`"
            style="min-height: 32px"
          >
            <v-btn
              small
              style="width: 100%"
              :disabled="item.disabled"
              :loading="hasWait($waits.onMmuTd1)"
              @click="runMenuItem(item)"
            >
              <v-icon left>
                {{ item.icon }}
              </v-icon>
              {{ item.label }}
            </v-btn>
          </v-list-item>
        </v-list>
      </v-menu>
    </foreignObject>
  </g>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import MmuMixin from '@/mixins/mmu'
import StateMixin from '@/mixins/state'

type MmuTd1Action =
  | 'measure'
  | 'measureMoves'
  | 'read'
  | 'applyColor'
  | 'autoOn'
  | 'autoOff'
  | 'enable'
  | 'disable'

interface MmuTd1Unit {
  firstGate: number
  hasBypass: boolean
  devices: (string | null | undefined)[]
}

interface MmuTd1Readings {
  colors: (string | null | undefined)[]
  tds: (number | null | undefined)[]
  modes: (string | null | undefined)[]
}

interface MmuTd1Scanner {
  gate: number
  serial: string
  shared: boolean
  bypass: boolean
  color: string | null
  td: number | null
  mode: string
}

interface MmuTd1MenuStatus {
  loaded: boolean
  unloaded: boolean
  gateEmpty: boolean
}

interface MmuTd1MenuEntry {
  action: MmuTd1Action
  command: string
  disabled: boolean
}

type MmuTd1TooltipLine =
  | { text: 'scanner'; serial: string }
  | { text: 'gate' | 'sharedBowdenGate'; gate: number }
  | { text: 'sharedBowden' }
  | { text: 'color'; color: string }
  | { text: 'noReading' }
  | { text: 'td'; td: string }
  | { text: 'enabled' | 'auto' | 'disabled' }

const hexColor = (color: string | null | undefined) => {
  if (!color || !/^#?[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(color)) return null

  return color.replace(/^#/, '').slice(0, 6).toLowerCase()
}

function sharedGate(unit: MmuTd1Unit) {
  const index = unit.devices.findIndex(
    (serial, gate) => !!serial && unit.devices.indexOf(serial) !== gate
  )

  return index < 0 ? -1 : unit.devices.indexOf(unit.devices[index])
}

// the scanner in the path of the selected gate, the bypass only meets one in the shared bowden
function mmuTd1Scanner(
  units: MmuTd1Unit[],
  gate: number,
  bypass: boolean,
  readings: MmuTd1Readings
) {
  const scanner = (unit: MmuTd1Unit, index: number, onBypass: boolean): MmuTd1Scanner | null => {
    const serial = unit.devices[index]
    if (!serial) return null

    const gateIndex = unit.firstGate + index
    const td = onBypass ? null : readings.tds[gateIndex]

    return {
      gate: onBypass ? gate : gateIndex,
      serial,
      shared: unit.devices.some((other, otherIndex) => otherIndex !== index && other === serial),
      bypass: onBypass,
      color: onBypass ? null : hexColor(readings.colors[gateIndex]),
      td: typeof td === 'number' && Number.isFinite(td) ? td : null,
      mode: readings.modes[gateIndex] ?? ''
    }
  }

  if (bypass) {
    for (const unit of units) {
      const index = unit.hasBypass ? sharedGate(unit) : -1
      if (index >= 0) return scanner(unit, index, true)
    }

    return null
  }

  const unit = units.find(
    unit => gate >= unit.firstGate && gate < unit.firstGate + unit.devices.length
  )

  return unit ? scanner(unit, gate - unit.firstGate, false) : null
}

function mmuTd1Tooltip(scanner: MmuTd1Scanner): MmuTd1TooltipLine[] {
  const lines: MmuTd1TooltipLine[] = [{ text: 'scanner', serial: scanner.serial }]
  if (scanner.bypass) lines.push({ text: 'sharedBowden' })
  else lines.push({ text: scanner.shared ? 'sharedBowdenGate' : 'gate', gate: scanner.gate })
  lines.push(scanner.color ? { text: 'color', color: scanner.color } : { text: 'noReading' })
  if (scanner.td !== null) lines.push({ text: 'td', td: scanner.td.toFixed(2) })
  if (scanner.mode === 'enabled' || scanner.mode === 'auto' || scanner.mode === 'disabled') {
    lines.push({ text: scanner.mode })
  }

  return lines
}

const entry = (action: MmuTd1Action, command: string, disabled = false): MmuTd1MenuEntry => ({
  action,
  command,
  disabled
})

function mmuTd1Menu(scanner: MmuTd1Scanner, status: MmuTd1MenuStatus): MmuTd1MenuEntry[] {
  // a reading belongs to a gate, the bypass has none, so its scanner is addressed by its serial
  const target = scanner.bypass ? `SERIAL=${scanner.serial}` : `GATE=${scanner.gate}`
  if (scanner.mode === 'disabled') return [entry('enable', `MMU_TD1 ${target} ENABLE=1`)]

  const disable = entry('disable', `MMU_TD1 ${target} ENABLE=0`)
  if (scanner.bypass) return [entry('read', `MMU_TD1 ${target} READ=1`), disable]

  // a loaded filament is in the scanner already, any other is driven down the bowden past it and back
  const measure = status.loaded
    ? entry('measure', `MMU_TD1 ${target} REGISTER=1`)
    : entry(
        'measureMoves',
        `MMU_CHECK_GATE ${target} TD1_UPDATE=1`,
        status.gateEmpty || !status.unloaded
      )

  return [
    measure,
    entry('applyColor', `MMU_TD1 ${target} SET_COLOR=1`, scanner.color === null),
    scanner.mode === 'auto'
      ? entry('autoOff', `MMU_TD1 ${target} AUTO=0`)
      : entry('autoOn', `MMU_TD1 ${target} AUTO=1`),
    disable
  ]
}

const SPECTRUM = ['#e5484d', '#f5a524', '#46a758', '#3bb8d8', '#3e63dd', '#b658c4']
const LENS = 6.4
const LENS_RADIUS = 4.2
const LABEL_X = 221

// the scan on every load entry is labeled with the state it is in
const MENU_ITEMS: Record<MmuTd1Action, { icon: string; label: string }> = {
  measure: { icon: '$mmuTd1Measure', label: 'measure' },
  measureMoves: { icon: '$mmuTd1Measure', label: 'measure_moves' },
  read: { icon: '$mmuTd1Measure', label: 'read_now' },
  applyColor: { icon: '$mmuTd1ApplyColor', label: 'apply_color' },
  autoOn: { icon: '$mmuTd1Auto', label: 'auto_off' },
  autoOff: { icon: '$mmuTd1Auto', label: 'auto_on' },
  enable: { icon: '$power', label: 'enable' },
  disable: { icon: '$power', label: 'disable' }
}

interface MmuTd1MenuItem extends MmuTd1MenuEntry {
  icon: string
  label: string
}

@Component({})
export default class MmuFilamentStatusTd1 extends Mixins(StateMixin, MmuMixin) {
  @Prop({ type: Number, required: true })
  readonly yPosition!: number

  readonly LENS = LENS
  readonly LENS_RADIUS = LENS_RADIUS
  readonly LABEL_X = LABEL_X
  readonly SEGMENT = ((2 * Math.PI * LENS) / SPECTRUM.length).toFixed(2)
  readonly LENS_RING = SPECTRUM.map((shade, index) => ({
    shade,
    turn: (index * 360) / SPECTRUM.length
  }))

  showMenu = false
  menuX = 0
  menuY = 0
  housing: Element | null = null

  mounted() {
    this.findHousing()
  }

  updated() {
    this.findHousing()
  }

  get units(): MmuTd1Unit[] {
    const mmuMachine = this.$typedState.printer.printer.mmu_machine
    // a lone unit's shared bowden also carries a bypass the machine reports as its own
    const single = this.numUnits === 1 && (this.mmuState?.has_bypass ?? false)
    const units: MmuTd1Unit[] = []
    for (let index = 0; index < this.numUnits; index++) {
      const unit = mmuMachine?.[`unit_${index}` as Klipper.MmuUnitKey]
      if (!unit) continue

      units.push({
        firstGate: unit.first_gate,
        hasBypass: unit.has_bypass || single,
        devices: unit.td1_devices ?? []
      })
    }

    return units
  }

  get scanner(): MmuTd1Scanner | null {
    return mmuTd1Scanner(this.units, this.gate, this.gate === this.TOOL_GATE_BYPASS, {
      colors: this.mmuState?.gate_td1_color ?? [],
      tds: this.mmuState?.gate_td ?? [],
      modes: this.mmuState?.td1 ?? []
    })
  }

  // the name, or the name and TD pair, is centered on the scanner
  get labelY(): number {
    return this.yPosition + (this.scanner?.td == null ? 4 : -2)
  }

  get noReadingPath(): string {
    const y = this.yPosition

    return `M248 ${y - 2} L252 ${y + 2} M248 ${y + 2} L252 ${y - 2}`
  }

  // plain text, an element in the tooltip would be drawn as part of the svg
  get tooltip(): string {
    if (!this.scanner) return ''

    return mmuTd1Tooltip(this.scanner)
      .map(line => this.tooltipLine(line))
      .join('\n')
  }

  get menuItems(): MmuTd1MenuItem[] {
    if (!this.scanner) return []

    const entries = mmuTd1Menu(this.scanner, {
      loaded: this.filamentPos === this.FILAMENT_POS_LOADED,
      unloaded: this.filamentPos === this.FILAMENT_POS_UNLOADED,
      gateEmpty: this.gateStatus[this.gate] === this.GATE_EMPTY
    })

    return entries.map(entry => ({
      ...entry,
      disabled: !this.klippyReady || !this.canSend || entry.disabled,
      icon: MENU_ITEMS[entry.action].icon,
      label: this.$t(`app.mmu.td1.${MENU_ITEMS[entry.action].label}`).toString()
    }))
  }

  tooltipLine(line: MmuTd1TooltipLine): string {
    const gate = this.$t('app.mmu.label.gate').toString()
    const shared = this.$t('app.mmu.td1.shared_bowden').toString()

    switch (line.text) {
      case 'scanner':
        return this.$t('app.mmu.td1.scanner', { serial: line.serial }).toString()
      case 'gate':
        return `${gate} ${line.gate}`
      case 'sharedBowdenGate':
        return `${shared} · ${gate} ${line.gate}`
      case 'sharedBowden':
        return shared
      case 'color':
        return this.$t('app.mmu.td1.color', { color: line.color }).toString()
      case 'noReading':
        return this.$t('app.mmu.td1.no_reading').toString()
      case 'td':
        return this.$t('app.mmu.td1.td', { td: line.td }).toString()
      default:
        return this.$t(`app.mmu.td1.mode_${line.text}`).toString()
    }
  }

  findHousing() {
    const housing = this.$refs.housing
    this.housing = housing instanceof Element ? housing : null
  }

  openMenu(event: MouseEvent) {
    this.menuX = event.clientX
    this.menuY = event.clientY
    this.showMenu = true
  }

  runMenuItem(item: MmuTd1MenuItem) {
    if (item.disabled) return

    this.showMenu = false
    this.sendGcode(item.command, this.$waits.onMmuTd1)
  }
}
</script>

<style scoped>
.td1-scanner {
  cursor: context-menu;
}

.td1-scanner text {
  fill: currentColor;
}

.td1-housing {
  fill: #9e9e9e;
  fill-opacity: 0.4;
  stroke: #808080;
  stroke-width: 1;
}

.td1-housing-fill,
.td1-lens-empty {
  fill: #424242;
  stroke: none;
}

.td1-no-reading {
  fill: none;
  stroke: #bdbdbd;
  stroke-width: 1.1;
  stroke-linecap: round;
}

.td1-overlay {
  pointer-events: none;
}

.td1-value {
  opacity: 0.7;
}

.v-list--dense .td1-subheader {
  height: auto;
}
</style>
