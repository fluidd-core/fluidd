<template>
  <v-container class="pa-0">
    <div class="d-flex flex-wrap align-center justify-start pt-2">
      <div
        v-for="(g, index) in displayGates"
        :key="`gate_${g}`"
        class="gate"
        :class="{ 'gate--menu': showContextMenu }"
        @click="handleClickGate(g, $event)"
        @contextmenu.prevent
      >
        <div
          class="clip-spool"
          :style="{ 'max-height': `${clipHeight}px` }"
        >
          <v-menu
            v-model="gateMenuVisible[g]"
            :position-x="menuX"
            :position-y="menuY"
            :close-on-content-click="false"
            :open-on-click="false"
            transition="slide-y-transition"
            absolute
            offset-y
          >
            <template #activator="{ attrs: menuAttrs }">
              <v-tooltip
                top
                :open-delay="500"
                :disabled="!showDetails"
                content-class="spool-tooltip"
              >
                <template #activator="{ on: tooltipOn, attrs: tooltipAttrs }">
                  <div
                    v-bind="{ ...menuAttrs, ...tooltipAttrs }"
                    v-on="{ ...tooltipOn }"
                  >
                    <mmu-spool
                      :width="$filters.getPixelsString(spoolWidth)"
                      :class="spoolClass(g)"
                      :gate-index="g"
                      :edit-gate-map="editGateMap"
                      :edit-gate-selected="editGateSelected"
                    />
                  </div>
                </template>

                <div class="spool-tooltip">
                  <div
                    v-if="tooltipTitle(g)"
                    class="d-block font-weight-bold"
                  >
                    {{ tooltipTitle(g) }}
                  </div>
                  <div class="text-pre-wrap">{{ tooltipText(g) }}</div>
                  <div
                    v-if="td1Color(g)"
                    class="d-flex align-center text-no-wrap"
                  >
                    <span>{{ $t('app.mmu.tooltip.measured_color') }}: {{ td1Color(g) }}</span>
                    <span
                      class="spool-tooltip-swatch ml-1"
                      :style="{ backgroundColor: td1Color(g) }"
                    />
                  </div>
                </div>
              </v-tooltip>
            </template>

            <v-list
              dense
              @mouseleave="closeContextMenu"
            >
              <v-subheader class="compact-subheader d-block text-subtitle-2 text-center mb-0 pb-2">
                {{ contextMenuHeader(g) }}
              </v-subheader>
              <v-divider class="mb-2" />
              <v-list-item
                v-for="(item, i) in contextMenuItems(g)"
                :key="i"
                style="min-height: 32px"
              >
                <v-btn
                  small
                  style="width: 100%"
                  :disabled="isItemDisabled(item)"
                  :loading="item.wait && hasWait(item.wait)"
                  @click="runMenuItem(item, g)"
                >
                  <v-icon left>
                    {{ item.icon }}
                  </v-icon>
                  {{ item.label }}
                </v-btn>
              </v-list-item>
            </v-list>
          </v-menu>

          <div
            v-if="isSelectedGate(g)"
            style="
              position: absolute;
              bottom: 0%;
              left: 0%;
              width: 100%;
              height: auto;
              background: none;
            "
          >
            <svg
              width="100%"
              height="100%"
              viewBox="0 0 80 60"
            >
              <defs>
                <clipPath id="clip-half">
                  <rect
                    x="0"
                    y="0"
                    width="80"
                    height="60"
                  />
                </clipPath>
                <radialGradient
                  id="spotlight"
                  cx="50%"
                  cy="70%"
                  r="50%"
                  fx="50%"
                  fy="100%"
                >
                  <stop
                    offset="0%"
                    style="stop-color: rgba(255, 255, 255, 0.9); stop-opacity: 1"
                  />
                  <stop
                    offset="100%"
                    style="stop-color: rgba(255, 255, 0, 0); stop-opacity: 0"
                  />
                </radialGradient>
              </defs>
              <rect
                x="0"
                y="0"
                width="100%"
                height="100%"
                fill="url(#spotlight)"
                clip-path="url(#clip-half)"
              />
            </svg>
          </div>
        </div>

        <mmu-gate-status
          :class="gateStatusClass(index)"
          :gate-index="g"
          :edit-gate-map="editGateMap"
          :edit-gate-selected="editGateSelected"
        />
      </div>
    </div>

    <mmu-unit-footer
      class="pt-0 position-relative"
      :style="footerStyle"
      :show-details="showDetails"
      :show-footer="showFooter"
      :unit-index="unitIndex"
    />
  </v-container>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import MmuGateStatus from '@/components/widgets/mmu/MmuGateStatus.vue'
import MmuSpool from '@/components/widgets/mmu/MmuSpool.vue'
import MmuUnitFooter from '@/components/widgets/mmu/MmuUnitFooter.vue'
import { Waits } from '@/globals'
import BrowserMixin from '@/mixins/browser'
import MmuMixin, { mmuGateWeight, mmuGateWeightText } from '@/mixins/mmu'
import StateMixin from '@/mixins/state'
import type { MmuGateDetails } from '@/types'
import { gcode } from '@/util/gcode-helpers'

type MmuGateMenuAction =
  | 'select'
  | 'preload'
  | 'load'
  | 'unload'
  | 'eject'
  | 'changeTool'
  | 'checkGate'
  | 'scanNfc'

interface MmuGateMenuStatus {
  gate: number
  bypass: boolean
  selected: boolean
  loaded: boolean
  unloaded: boolean
  gateEmpty: boolean
  hasTool: boolean
  canCrossload: boolean
  selectedOnSameUnit: boolean
  hasNfcReader: boolean
  nfcReaderDisabled: boolean
}

interface MmuGateMenuEntry {
  action: MmuGateMenuAction
  command: string
  disabled: boolean
}

const menuEntry = (
  action: MmuGateMenuAction,
  command: string,
  disabled = false
): MmuGateMenuEntry => ({
  action,
  command,
  disabled
})

function mmuGateMenu(status: MmuGateMenuStatus): MmuGateMenuEntry[] {
  const { gate, selected, loaded, unloaded, canCrossload } = status
  const load = menuEntry('load', 'MMU_LOAD', !selected || !unloaded)
  const unload = menuEntry('unload', 'MMU_UNLOAD', !selected || unloaded)

  if (status.bypass) {
    return [menuEntry('select', '', selected || !unloaded), load, unload]
  }

  const reachable = selected ? !loaded : unloaded || !status.selectedOnSameUnit || canCrossload

  const entries = [
    menuEntry('select', '', selected || loaded),
    menuEntry('preload', gcode`MMU_PRELOAD GATE=${gate}`, !reachable),
    // Change Tool needs a tool mapped to the gate
    selected ? load : menuEntry('changeTool', gcode`MMU_CHANGE_TOOL GATE=${gate}`, !status.hasTool),
    unload,
    menuEntry('eject', gcode`MMU_EJECT GATE=${gate}`, !selected && !canCrossload),
    menuEntry('checkGate', gcode`MMU_CHECK_GATE GATE=${gate}`)
  ]

  if (status.hasNfcReader) {
    const blocked = status.nfcReaderDisabled || status.gateEmpty || !reachable
    entries.push(menuEntry('scanNfc', gcode`MMU_NFC_SCAN GATE=${gate}`, blocked))
  }

  return entries
}

type MenuAction = { kind: 'gcode'; command: string } | { kind: 'call'; fn: (gate: number) => void }

const MENU_ITEMS: Record<MmuGateMenuAction, { icon: string; label: string; wait?: string }> = {
  select: { icon: '$mmuSelectGate', label: 'btn.select' },
  preload: { icon: '$mmuPreload', label: 'btn.preload', wait: Waits.onMmuPreload },
  load: { icon: '$mmuLoad', label: 'btn.load', wait: Waits.onMmuLoad },
  unload: { icon: '$mmuUnload', label: 'btn.unload', wait: Waits.onMmuUnload },
  eject: { icon: '$mmuEject', label: 'btn.eject', wait: Waits.onMmuEject },
  changeTool: { icon: '$mmuChangeTool', label: 'btn.change_tool', wait: Waits.onMmuChangeTool },
  checkGate: { icon: '$mmuCheckGate', label: 'btn.check_gate', wait: Waits.onMmuCheckGate },
  scanNfc: { icon: '$mmuScanNfc', label: 'btn.scan_nfc', wait: Waits.onMmuNfcScan }
}

type ContextMenuItem = {
  icon: string
  label: string
  wait?: string
  disabled?: boolean
  action: MenuAction
}

@Component({
  components: { MmuSpool, MmuGateStatus, MmuUnitFooter }
})
export default class MmuUnit extends Mixins(BrowserMixin, StateMixin, MmuMixin) {
  @Prop({ required: false, default: 0 })
  readonly unitIndex!: number

  @Prop({ required: false, default: null })
  readonly editGateMap!: MmuGateDetails[] | null

  @Prop({ required: false, default: -1 })
  readonly editGateSelected!: number

  @Prop({ required: false, default: true })
  readonly showContextMenu!: boolean

  @Prop({ required: false, default: true })
  readonly showDetails!: boolean

  @Prop({ required: false, default: true })
  readonly showFooter!: boolean

  @Prop({ required: false, default: false })
  readonly hideBypass!: boolean

  gateMenuVisible: Record<number, boolean> = {}

  closeTimeout: ReturnType<typeof setTimeout> | null = null
  menuX = 0
  menuY = 0

  get mmuMachineUnit() {
    return this.unitDetails(this.unitIndex)
  }

  get unitGateRange(): number[] {
    if (this.unitIndex < 0) return []
    return Array.from(
      { length: this.mmuMachineUnit.numGates },
      (v, k) => k + this.mmuMachineUnit.firstGate
    )
  }

  get displayGates(): number[] {
    const gates = this.unitGateRange
    return this.showBypass ? [...gates, this.TOOL_GATE_BYPASS] : gates
  }

  isSelectedGate(g: number): boolean {
    return (
      (this.editGateMap && this.editGateSelected === g) || (!this.editGateMap && this.gate === g)
    )
  }

  get clipHeight(): number {
    return Math.trunc(this.spoolWidth * 1.6)
  }

  get showBypass() {
    if (this.hideBypass) return false
    if (this.unitIndex < 0) return true

    return this.mmuMachineUnit.hasBypass
  }

  contextMenuHeader(gate: number): string {
    if (gate >= 0) return this.$t('app.mmu.label.gate') + ' ' + gate
    return 'Bypass'
  }

  tooltipTitle(gate: number): string | null {
    const details = this.gateDetails(gate)
    if (details.status === this.GATE_EMPTY) return null

    return details.filamentName
  }

  tooltipText(gate: number): string {
    const details = this.gateDetails(gate)
    if (details.status === this.GATE_EMPTY) {
      return this.$t('app.mmu.tooltip.empty').toString()
    }
    const output = []

    const tempStr = details.temperature > 0 ? ` | ${details.temperature}°C` : ''
    output.push(details.material + tempStr)

    const vendor = this.spoolmanSpool(details.spoolId)?.filament?.vendor?.name || details.vendor
    if (vendor) output.push(this.$t('app.mmu.label.vendor').toString() + ': ' + vendor)

    if (details.color && details.color !== '#808182E3') {
      const color = details.color
      output.push(
        this.$t('app.mmu.tooltip.color').toString() +
          ': ' +
          color.substring(0, 7) +
          (color.length > 7 && color.substring(7, 9) !== 'FF' ? color.substring(7, 9) : '')
      )
    }

    const td = this.gateTd(gate)
    if (td != null) output.push(this.$t('app.mmu.label.td').toString() + ': ' + td)

    if (details.spoolId && details.spoolId > 0) {
      output.push(this.$t('app.mmu.tooltip.spoolid').toString() + ': ' + details.spoolId)
    }

    const weight = mmuGateWeightText(
      mmuGateWeight(
        (this.spoolmanSupport === 'off' ? null : this.spoolmanSpool(details.spoolId)) ?? null,
        this.mmuState?.gate_remaining_weight?.[gate],
        this.mmuState?.gate_initial_weight?.[gate]
      )
    )
    if (weight) output.push(this.$t('app.mmu.tooltip.weight').toString() + ': ' + weight)

    return output.join('\n')
  }

  td1Color(gate: number): string | undefined {
    const color = this.mmuState?.gate_td1_color?.[gate]
    if (!color || this.gateDetails(gate).status === this.GATE_EMPTY) return undefined

    return this.fromColorString(color).substring(0, 7)
  }

  gateStatusClass(index: number): string[] {
    const firstGate = this.unitIndex < 0 || index === 0
    const lastGate = index === this.displayGates.length - 1

    const classes = ['gate-status-row']
    if (firstGate) classes.push('first-gate')
    if (lastGate) classes.push('last-gate')
    return classes
  }

  spoolClass(gate: number): string[] {
    const classes = []
    if (
      (this.editGateMap && this.editGateSelected === gate) ||
      (!this.editGateMap && this.gate === gate)
    ) {
      classes.push('highlight-spool')
    } else {
      if (!this.isMobileViewport) classes.push('hover-effect')
      if (this.editGateMap) {
        classes.push('unhighlight-spool')
      }
    }
    return classes
  }

  get footerStyle() {
    const numSpools = this.mmuMachineUnit.numGates + (this.showBypass ? 1 : 0)
    const maxWidth = this.spoolWidth * numSpools + 32
    return { maxWidth: `${maxWidth}px` }
  }

  // Gate context menu handling...

  private isItemDisabled(item: ContextMenuItem): boolean {
    return !this.klippyReady || !!item.disabled
  }

  private runMenuItem(item: ContextMenuItem, gate: number) {
    if (this.isItemDisabled(item)) return

    this.closeContextMenu()

    if (item.action.kind === 'gcode') {
      this.sendGcode(item.action.command, item.wait)
    } else {
      item.action.fn(gate)
    }
  }

  menuStatus(gate: number): MmuGateMenuStatus {
    const { firstGate, numGates, canCrossload } = this.mmuMachineUnit
    const unitKey = `unit_${this.unitIndex}` as Klipper.MmuUnitKey
    const nfcReaders = this.$typedState.printer.printer.mmu_machine?.[unitKey]?.nfc_readers

    return {
      gate,
      bypass: gate === this.TOOL_GATE_BYPASS,
      selected: gate === this.gate,
      loaded: this.filamentPos === this.FILAMENT_POS_LOADED,
      unloaded: this.filamentPos === this.FILAMENT_POS_UNLOADED,
      gateEmpty: this.mmuState?.gate_status?.[gate] === this.GATE_EMPTY,
      hasTool: this.ttgMap.includes(gate),
      canCrossload,
      selectedOnSameUnit: this.gate >= firstGate && this.gate < firstGate + numGates,
      hasNfcReader: !!nfcReaders?.[gate - firstGate],
      nfcReaderDisabled: (this.mmuState?.nfc ?? []).some(
        nfc => nfc.gates?.[gate]?.enabled === false
      )
    }
  }

  contextMenuItems(gate: number): ContextMenuItem[] {
    const entries = mmuGateMenu(this.menuStatus(gate))
    const items = entries.map(entry => this.menuItem(entry))
    if (gate < 0) return items

    items.splice(entries.findIndex(entry => entry.action === 'checkGate') + 1, 0, {
      icon: '$mmuEditGateMap',
      label: this.$t('app.mmu.btn.edit_gate_map').toString(),
      action: { kind: 'call', fn: gate => this.editFilament(gate) }
    })

    return items
  }

  private menuItem(entry: MmuGateMenuEntry): ContextMenuItem {
    const { icon, label, wait } = MENU_ITEMS[entry.action]
    const item = {
      icon,
      label: this.$t(`app.mmu.${label}`).toString(),
      disabled: !this.canSend || entry.disabled
    }
    if (entry.action === 'select') {
      return {
        ...item,
        disabled: item.disabled || this.isPrinting,
        action: { kind: 'call', fn: gate => this.selectGate(gate) }
      }
    }
    if (entry.action === 'changeTool') item.disabled ||= this.isPrinting

    return { ...item, wait, action: { kind: 'gcode', command: entry.command } }
  }

  private selectGate(gate: number) {
    this.$emit('select-gate', gate)
  }

  private editFilament(gate: number) {
    this.$emit('edit-filament', gate)
  }

  handleClickGate(gate: number, e: MouseEvent) {
    if (this.showContextMenu) return this.openContextMenu(gate, e)
    this.selectGate(gate)
  }

  openContextMenu(gate: number, e: MouseEvent) {
    e.preventDefault()

    this.menuX = e.clientX - 20
    this.menuY = e.clientY - 20

    this.closeContextMenu()

    this.$set(this.gateMenuVisible, gate, true)
    this.closeTimeout = setTimeout(() => {
      this.closeContextMenu()
    }, 6000)
  }

  closeContextMenu() {
    this.clearCloseTimeout()
    Object.keys(this.gateMenuVisible).forEach(key => {
      this.$set(this.gateMenuVisible, Number(key), false)
    })
  }

  clearCloseTimeout() {
    if (this.closeTimeout === null) return
    clearTimeout(this.closeTimeout)
    this.closeTimeout = null
  }

  beforeDestroy() {
    this.clearCloseTimeout()
  }
}
</script>

<style scoped>
.spool-tooltip {
  max-width: 200px;
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.spool-tooltip-swatch {
  flex: none;
  width: 12px;
  height: 12px;
  border: 1px solid #ffffff80;
  border-radius: 2px;
}

.gate-status-row {
  box-shadow: inset 0px 4px 4px -4px #ffffff80;
  padding-top: 2px;
  padding-bottom: 2px;
  position: relative;
  z-index: 1;
  background-image: linear-gradient(to bottom, #d0d0d0 0%, #f0f0f0 100%);
}

.theme--dark .gate-status-row {
  background-image: linear-gradient(to bottom, #3c3c3c 0%, #2c2c2c 100%);
}

.first-gate {
  border-radius: 8px 0 0 0;
  margin-left: -16px;
  padding-left: 16px;
}

.last-gate {
  border-radius: 0 8px 0 0;
  margin-right: -16px;
  padding-right: 16px;
}

.first-gate.last-gate {
  border-radius: 8px 8px 0 0;
}

.clip-spool {
  position: relative;
  margin-top: 8px;
}

.gate {
  font-size: 0px;
  border-radius: 12px;
  line-height: 1em;
  cursor: pointer;
}

.gate--menu {
  cursor: context-menu;
}

.highlight-spool {
  transform: translateY(-8px);
  opacity: 1;
}

.unhighlight-spool {
  opacity: 0.4;
}

.hover-effect {
  transition: transform 0.2s ease-in-out;
}

.hover-effect:hover {
  transform: translateY(-5px);
  opacity: 1;
}

.v-list--dense .compact-subheader {
  height: auto;
}
</style>
