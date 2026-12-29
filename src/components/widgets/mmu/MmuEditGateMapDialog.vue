<template>
  <div>
    <app-dialog
      v-model="open"
      width="800"
      title-shadow
      :fullscreen="isMobileViewport"
      :title="$t('app.mmu.title.edit_gate_map')"
      @save="commit"
      @cancel="close"
    >
      <!-- UPPER SECTION -->
      <v-card-subtitle v-if="editGateMap.length > 0">
        <v-container
          fluid
          pa-2
        >
          <!-- HEADER -->
          <v-row>
            <v-col
              cols="8"
              class="d-flex justify-start align-center pa-0"
            >
              {{ $t('app.mmu.msg.select_gate') }}
            </v-col>
            <v-col
              cols="4"
              class="d-flex justify-end pa-0"
            >
              <v-btn
                small
                color="secondary"
                class="small-font"
                :loading="hasWait($waits.onMmuTtgMap)"
                @click="resetGateMap()"
              >
                {{ $t('app.mmu.label.reset') }}
              </v-btn>
            </v-col>
          </v-row>

          <!-- DISPLAY GATES -->
          <v-row align="start">
            <v-col class="d-flex justify-start align-center pa-0">
              <mmu-machine
                :show-context-menu="false"
                :show-details="false"
                :edit-gate-map="editGateMap"
                :edit-gate-selected="editGateSelected"
                :hide-bypass="true"
                @select-gate="selectGate"
              />
            </v-col>
          </v-row>
        </v-container>
      </v-card-subtitle>

      <v-divider />

      <!-- LOWER SECTION -->
      <v-card-text class="px-4 pb-4">
        <div class="fixed-area">
          <transition name="fade">
            <div
              v-if="editGateSelected === -1"
              class="overlay-text"
            >
              {{ $t('app.mmu.msg.select_gate') }}
            </div>
          </transition>

          <transition name="fade">
            <v-container
              v-if="editGateSelected !== -1"
              fluid
              pa-2
            >
              <v-row class="ms-0 me-0 mb-4">
                <v-col class="d-flex justify-start align-center pa-0 small-font text--secondary">
                  <div v-if="spoolmanSupport === SPOOLMAN_PULL">
                    {{
                      $t('app.mmu.msg.spoolman_pull', {
                        mode: spoolmanSupport
                      })
                    }}
                  </div>
                  <div v-else-if="spoolmanSupport === SPOOLMAN_OFF">
                    {{
                      $t('app.mmu.msg.spoolman_off', {
                        mode: spoolmanSupport
                      })
                    }}
                  </div>
                  <div v-else>
                    {{
                      $t('app.mmu.msg.spoolman_other', {
                        mode: spoolmanSupport
                      })
                    }}
                  </div>
                </v-col>
              </v-row>

              <!-- GATE DETAILS-->
              <v-row>
                <v-col
                  cols="12"
                  md="6"
                  class="d-flex flex-column justify-start align-left pa-0 pt-3"
                  style="height: 100%"
                >
                  <v-row>
                    <v-col
                      cols="6"
                      class="pt-5 ps-6"
                    >
                      <v-switch
                        v-model="useSpoolman"
                        :label="$t('app.mmu.label.spoolman')"
                        :disabled="
                          spoolmanSupport === SPOOLMAN_PULL || spoolmanSupport === SPOOLMAN_OFF
                        "
                        hide-details
                        class="short-switch"
                      />
                    </v-col>
                    <v-col cols="6">
                      <v-text-field
                        v-model="spoolId"
                        type="number"
                        class="force-spin-buttons"
                        :label="$t('app.mmu.label.spoolman_id')"
                        :rules="spoolIdRules()"
                        :disabled="
                          !useSpoolman ||
                          spoolmanSupport === SPOOLMAN_PULL ||
                          spoolmanSupport === SPOOLMAN_OFF
                        "
                        :hide-spin-buttons="
                          !useSpoolman ||
                          spoolmanSupport === SPOOLMAN_PULL ||
                          spoolmanSupport === SPOOLMAN_OFF
                        "
                        outlined
                        dense
                        @blur="adjustSpoolId"
                      />
                    </v-col>
                  </v-row>

                  <v-row>
                    <v-col
                      cols="12"
                      class="ps-6"
                    >
                      <v-text-field
                        v-model.trim="editGateMap[editGateSelected].filamentName"
                        :label="$t('app.mmu.label.filament_name')"
                        :disabled="useSpoolman || spoolmanSupport === SPOOLMAN_PULL"
                        outlined
                        dense
                        clearable
                        hide-details
                        @blur="adjustName"
                      />
                    </v-col>
                  </v-row>

                  <v-row>
                    <v-col
                      cols="6"
                      class="ps-6"
                    >
                      <v-text-field
                        v-model.trim="editGateMap[editGateSelected].material"
                        :label="$t('app.mmu.label.material')"
                        :disabled="useSpoolman || spoolmanSupport === SPOOLMAN_PULL"
                        outlined
                        dense
                        clearable
                        hide-details
                        @blur="adjustMaterial"
                      />
                    </v-col>
                    <v-col cols="2" />
                    <v-col cols="4">
                      <v-text-field
                        v-model="editGateMap[editGateSelected].temperature"
                        type="number"
                        :label="$t('app.mmu.label.temperature')"
                        :disabled="useSpoolman || spoolmanSupport === SPOOLMAN_PULL"
                        :hide-spin-buttons="useSpoolman || spoolmanSupport === SPOOLMAN_PULL"
                        suffix="°C"
                        :rules="temperatureRules()"
                        outlined
                        dense
                        hide-details
                        @blur="adjustTemperature"
                      />
                    </v-col>
                  </v-row>

                  <v-row v-if="hasVendor || hasTd">
                    <v-col
                      cols="6"
                      class="ps-6"
                    >
                      <v-text-field
                        v-if="hasVendor"
                        v-model.trim="editGateMap[editGateSelected].vendor"
                        :label="$t('app.mmu.label.vendor')"
                        :disabled="useSpoolman || spoolmanSupport === SPOOLMAN_PULL"
                        outlined
                        dense
                        clearable
                        hide-details
                        @blur="adjustVendor"
                      />
                    </v-col>
                    <v-col cols="2" />
                    <v-col
                      v-if="hasTd"
                      cols="4"
                    >
                      <v-text-field
                        v-model="editGateTd[editGateSelected]"
                        type="number"
                        :label="$t('app.mmu.label.td')"
                        :rules="tdRules()"
                        hide-spin-buttons
                        outlined
                        dense
                        hide-details
                      >
                        <template
                          v-if="td1Color"
                          #append
                        >
                          <v-tooltip top>
                            <template #activator="{ on, attrs }">
                              <span
                                class="td1-swatch"
                                :style="{ backgroundColor: td1Color }"
                                v-bind="attrs"
                                v-on="on"
                              />
                            </template>
                            <span>{{ $t('app.mmu.tooltip.measured_color') }}: {{ td1Color }}</span>
                          </v-tooltip>
                        </template>
                      </v-text-field>
                    </v-col>
                  </v-row>

                  <v-row class="pt-3 pb-3 ps-3">
                    <v-divider />
                  </v-row>

                  <v-row>
                    <v-col
                      cols="12"
                      class="ps-6"
                    >
                      <v-switch
                        v-model="selectedGateStatus"
                        :label="selectedGateStatusLabel"
                        hide-details
                        class="short-switch"
                      />
                    </v-col>
                  </v-row>

                  <v-row>
                    <v-col cols="12">
                      <v-subheader class="speed-slider-subheader ps-6 pe-1">
                        <v-icon
                          small
                          class="mr-2"
                        >
                          $mmuLoadSpeed
                        </v-icon>
                        <span>{{ $t('app.mmu.label.load_speed') }}</span>
                        <v-spacer />
                        <v-text-field
                          v-model="editGateMap[editGateSelected].speedOverride"
                          type="number"
                          suffix="%"
                          hide-spin-buttons
                          hide-details
                          outlined
                          dense
                          readonly
                          class="_slider-input d-flex align-center pt-1"
                        >
                          <template #append>
                            <v-icon
                              small
                              @click="resetSpeed()"
                            >
                              $mmuResetSpeed
                            </v-icon>
                          </template>
                        </v-text-field>
                      </v-subheader>

                      <v-card-text class="pb-0 pe-0 pt-1 d-flex align-center">
                        <app-slider
                          v-model="editGateMap[editGateSelected].speedOverride"
                          :min="10"
                          :max="150"
                          hide-details
                        >
                          <template #prepend>
                            <v-icon @click="decrementSpeed"> $mmuDecrementSpeed </v-icon>
                          </template>
                          <template #append>
                            <v-icon @click="incrementSpeed"> $mmuIncrementSpeed </v-icon>
                          </template>
                        </app-slider>
                      </v-card-text>
                    </v-col>
                  </v-row>

                  <v-row>
                    <v-spacer />
                  </v-row>
                </v-col>

                <v-col
                  cols="12"
                  md="6"
                  class="d-flex flex-column justify-start align-center pa-0 pt-3"
                >
                  <div v-if="!useSpoolman">
                    <v-color-picker
                      v-model="editGateMap[editGateSelected].color"
                      hide-inputs
                      swatches-max-height="120px"
                      show-swatches
                      mode="hexa"
                      show-alpha
                      hide-opacity="false"
                    />
                  </div>
                  <div v-else>
                    <div
                      :class="!spoolIdExists ? 'no-spool' : ''"
                      style="align-items: center"
                    >
                      <button
                        type="button"
                        class="spool-select-btn"
                        :aria-label="$t('app.mmu.label.choose_spool').toString()"
                        @click="handleSelectSpool()"
                      >
                        <app-spool-icon
                          :colors="spoolmanFilament?.colors"
                          :multi-color-direction="spoolmanFilament?.multi_color_direction"
                          :size="120"
                        />
                      </button>
                      <div class="pt-4">
                        {{ spoolmanLastUsed }}
                      </div>
                      <div>
                        <strong>{{ spoolmanRemainingWeight }}</strong>
                        <small class="ml-1">/ {{ spoolmanTotalWeight }}</small>
                      </div>
                    </div>
                    <div style="padding-top: 12px">
                      <v-btn
                        block
                        color="secondary"
                        class="spoolman-btn"
                        @click="handleSelectSpool()"
                      >
                        <v-icon> $mmuChooseSpool </v-icon>
                        {{ $t('app.mmu.label.choose_spool') }}
                      </v-btn>
                    </div>
                  </div>
                </v-col>
              </v-row>
            </v-container>
          </transition>
        </div>
      </v-card-text>
    </app-dialog>
  </div>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins, VModel, Prop, Watch } from 'vue-property-decorator'
import MmuMachine from '@/components/widgets/mmu/MmuMachine.vue'
import BrowserMixin from '@/mixins/browser'
import MmuMixin from '@/mixins/mmu'
import StateMixin from '@/mixins/state'
import type { Filament, Spool, SpoolSelectionDialogState } from '@/store/spoolman/types'
import type { MmuGateDetails } from '@/types'
import { encodeGcodeParamValue, gcodeCommandBuilder } from '@/util/gcode-helpers'

@Component({
  components: { MmuMachine }
})
export default class MmuEditGateMapDialog extends Mixins(BrowserMixin, StateMixin, MmuMixin) {
  @VModel({ required: true })
  open!: boolean

  @Prop({ required: false, default: null })
  readonly initialGate!: number | null

  private editGateMap: MmuGateDetails[] = []
  private initialGateTd: (number | null)[] = []
  private editGateTd: (number | string | null)[] = []
  private editGateSelected: number = -1

  @Watch('open')
  onOpenChanged() {
    this.initialize()
  }

  @Watch('gateMap')
  onGateMapChanged() {
    this.initialize()
  }

  private initialize() {
    if (this.open) {
      this.editGateMap = Array.from(this.gateMap)
      this.initialGateTd = Array.from(this.mmuState?.gate_td ?? [])
      this.editGateTd = Array.from(this.initialGateTd)

      if (
        typeof this.initialGate === 'number' &&
        this.initialGate >= 0 &&
        this.initialGate < this.editGateMap.length
      ) {
        this.editGateSelected = this.initialGate
      } else {
        this.editGateSelected = -1
      }
    } else {
      this.editGateMap = []
      this.editGateSelected = -1
    }
  }

  private selectGate(gate: number) {
    if (this.editGateSelected !== -1) this.adjustSpoolId() // Get rid of null possibility
    if (this.editGateSelected === gate) {
      this.editGateSelected = -1
    } else {
      this.editGateSelected = gate

      // Clean up stale spool_id's
      if (this.spoolmanSupport === this.SPOOLMAN_OFF) {
        this.editGateMap[this.editGateSelected].spoolId = -1
      }
    }
  }

  private handleEscapePress(event: KeyboardEvent) {
    if (event.key === 'Escape' || event.keyCode === 27) {
      this.editGateSelected = -1
    }
  }

  private adjustName() {
    const filamentName = this.editGateMap[this.editGateSelected].filamentName ?? ''
    this.editGateMap[this.editGateSelected].filamentName = filamentName.trim().replace(/[#'"]/g, '')
  }

  private adjustMaterial() {
    const material = this.editGateMap[this.editGateSelected].material ?? ''
    this.editGateMap[this.editGateSelected].material = material.trim().replace(/[#'"]/g, '')
  }

  private adjustVendor() {
    const vendor = this.editGateMap[this.editGateSelected].vendor ?? ''
    this.editGateMap[this.editGateSelected].vendor = vendor.trim().replace(/[#'"]/g, '')
  }

  get hasVendor(): boolean {
    return this.mmuState?.gate_vendor != null
  }

  get hasTd(): boolean {
    return this.mmuState?.gate_td != null
  }

  get td1Color(): string | null {
    const color = this.mmuState?.gate_td1_color?.[this.editGateSelected]

    return color ? this.fromColorString(color).substring(0, 7) : null
  }

  private isValidTd(v: string | number | null): boolean {
    const value = String(v ?? '').trim()

    return value === '' || parseFloat(value) > 0
  }

  private tdRules() {
    return [(v: string | number | null) => this.isValidTd(v) || this.$t('app.mmu.msg.bad_td')]
  }

  get spoolId(): number | null {
    if (!this.editGateMap || !this.editGateMap[this.editGateSelected]) {
      return null
    }
    return this.editGateMap[this.editGateSelected].spoolId
  }

  set spoolId(newSpoolIdStr: string | null) {
    const newSpoolId = newSpoolIdStr ? parseInt(newSpoolIdStr, 10) : null
    this.editGateMap[this.editGateSelected].spoolId =
      newSpoolId !== null && !Number.isNaN(newSpoolId) ? newSpoolId : null
  }

  @Watch('spoolId')
  onSpoolIdChanged(newSpoolId: number | null) {
    if (newSpoolId !== null && newSpoolId > 0) {
      const spool = this.spoolmanSpool(newSpoolId)
      if (!spool) return

      this.editGateMap[this.editGateSelected].filamentName =
        spool.filament?.name ?? this.$t('app.mmu.label.unknown').toString()
      this.editGateMap[this.editGateSelected].material =
        spool.filament?.material ?? this.$t('app.mmu.label.unknown').toString()
      this.editGateMap[this.editGateSelected].vendor = spool.filament?.vendor?.name ?? ''
      const color = this.fromColorString(spool.filament?.color_hex ?? '')
      this.editGateMap[this.editGateSelected].color = color
      this.editGateMap[this.editGateSelected].temperature =
        spool.filament?.settings_extruder_temp ?? -1
    }
  }

  private spoolIdRules() {
    const spools: Spool[] = this.$typedGetters['spoolman/getAvailableSpools']
    return [
      (v: number) => {
        if (!v || v <= 0) return true
        const spoolExists = spools.some(spool => spool.id === v) ?? null
        return spoolExists ? true : this.$t('app.mmu.msg.no_matching_spool')
      }
    ]
  }

  private adjustSpoolId() {
    const spoolId = this.editGateMap[this.editGateSelected].spoolId ?? -1
    this.editGateMap[this.editGateSelected].spoolId = spoolId
  }

  get spoolIdExists(): boolean {
    const spools: Spool[] = this.$typedGetters['spoolman/getAvailableSpools']
    return spools.some(spool => spool.id === this.spoolId)
  }

  get maxFilamentTemperature(): number {
    const extruderName = this.gateExtruderName(this.editGateSelected)
    return Math.floor(
      this.$typedState.printer.printer.configfile.settings[extruderName]?.max_temp ?? 500
    )
  }

  private temperatureRules() {
    return [
      (v: string | number) => {
        const num = parseFloat(String(v))
        return !Number.isNaN(num) && num >= 100 && num <= this.maxFilamentTemperature
          ? true
          : this.$t('app.mmu.msg.bad_temperature')
      }
    ]
  }

  private adjustTemperature() {
    const gate = this.editGateMap[this.editGateSelected]
    // The field stores the input text, which Happy Hare can't parse as an integer
    const temp = Math.floor(parseFloat(String(gate.temperature)))
    gate.temperature = Number.isNaN(temp)
      ? 100
      : Math.min(Math.max(temp, 100), this.maxFilamentTemperature)
  }

  get useSpoolman(): boolean {
    const spoolId = this.editGateMap[this.editGateSelected].spoolId
    return spoolId === null || spoolId > 0
  }

  set useSpoolman(newValue) {
    if (!newValue) {
      this.editGateMap[this.editGateSelected].spoolId = -1
    } else {
      this.editGateMap[this.editGateSelected].spoolId = null
    }
  }

  get selectedGateStatus(): boolean {
    return (
      this.editGateMap[this.editGateSelected].status === 1 ||
      this.editGateMap[this.editGateSelected].status === 2
    )
  }

  set selectedGateStatus(value: boolean) {
    this.editGateMap[this.editGateSelected].status = value ? this.GATE_AVAILABLE : this.GATE_EMPTY
  }

  get selectedGateStatusLabel(): string {
    const status = this.editGateMap[this.editGateSelected].status
    if (status === this.GATE_UNKNOWN) {
      return this.$t('app.mmu.msg.filament_unknown').toString()
    } else if (status === this.GATE_EMPTY) {
      return this.$t('app.mmu.msg.filament_empty').toString()
    }
    return this.$t('app.mmu.msg.filament_available').toString()
  }

  handleSelectSpool() {
    this.$typedCommit('spoolman/setDialogState', {
      show: true,
      spoolSelectionOnly: true
    })
  }

  @Watch('$typedState.spoolman.dialog')
  onSpoolmanChanged(newDialog: SpoolSelectionDialogState) {
    if (newDialog.selectedSpoolId != null) {
      this.editGateMap[this.editGateSelected].spoolId = newDialog.selectedSpoolId
    }
  }

  get spoolmanFilament(): Filament | undefined {
    const spoolId = this.editGateMap[this.editGateSelected].spoolId ?? -1
    return this.spoolmanSpool(spoolId)?.filament
  }

  get spoolmanRemainingWeight() {
    const spoolId = this.editGateMap[this.editGateSelected].spoolId ?? -1
    const spool = this.spoolmanSpool(spoolId)
    if (spool) {
      const remaining = spool.remaining_weight ?? 0
      return `${remaining.toFixed(0)}g`
    }
    return '-'
  }

  get spoolmanTotalWeight() {
    const spoolId = this.editGateMap[this.editGateSelected].spoolId ?? -1
    const spool = this.spoolmanSpool(spoolId)
    if (spool) {
      const total = spool.initial_weight || spool.filament?.weight || 0
      if (total <= 0) return '-'
      if (total < 1000) {
        return `${total.toFixed(0)}g`
      }

      let totalRound = Math.round(total / 1000)
      if (totalRound !== total / 1000) {
        totalRound = Math.round(total / 100) / 10
      }
      return `${totalRound}kg`
    }
    return '-'
  }

  get spoolmanLastUsed() {
    const spoolId = this.editGateMap[this.editGateSelected].spoolId ?? -1
    const spool = this.spoolmanSpool(spoolId)
    let usedStr = '-'

    if (spool) {
      const lastUsed = spool.last_used
      if (!lastUsed) {
        usedStr = this.$t('app.mmu.label.spoolman_never').toString()
      } else {
        const date = new Date(lastUsed)
        const now = new Date()
        const diff = now.getTime() - date.getTime()

        if (diff <= 1000 * 60 * 60 * 24) return this.$t('app.mmu.label.spoolman_today')
        if (diff <= 1000 * 60 * 60 * 24 * 2) return this.$t('app.mmu.label.spoolman_yesterday')
        if (diff <= 1000 * 60 * 60 * 24 * 14) {
          const days = Math.floor(diff / (1000 * 60 * 60 * 24))
          usedStr = this.$t('app.mmu.label.spoolman_days_ago', { days }).toString()
        }
        usedStr = date.toLocaleDateString()
      }
    }
    return `${this.$t('app.mmu.label.spoolman_last_used')}: ${usedStr}`
  }

  decrementSpeed(): void {
    let value = this.editGateMap[this.editGateSelected].speedOverride
    value = value > 10 ? Math.round(value - 10) : 10
    this.editGateMap[this.editGateSelected].speedOverride = value
  }

  incrementSpeed(): void {
    let value = this.editGateMap[this.editGateSelected].speedOverride
    value = value < 150 ? Math.round(value + 10) : 150
    this.editGateMap[this.editGateSelected].speedOverride = value
  }

  private resetSpeed(): void {
    this.editGateMap[this.editGateSelected].speedOverride = 100
  }

  // Actions...

  async resetGateMap() {
    const result = await this.$confirm(this.$tc('app.mmu.msg.reset_gate_map_confirmation', 1))

    if (result) this.executeResetGateMap()
  }

  executeResetGateMap() {
    this.initialize()
    const command = gcodeCommandBuilder('MMU_GATE_MAP', {
      RESET: 1,
      // Required by Happy Hare 4.x, but makes 3.x overwrite the default temperatures
      GATES: this.hasVendor && this.gateMap.map(gate => gate.index).join(',')
    })
    this.sendGcode(command, this.$waits.onMmuGateMap)
  }

  close() {
    this.$emit('close')
    this.editGateMap = []
    this.editGateSelected = -1
    this.open = false
  }

  commit() {
    // The form only validates the fields of the selected gate
    const invalidTdGate = this.editGateTd.findIndex(td => !this.isValidTd(td))
    if (invalidTdGate !== -1) {
      this.editGateSelected = invalidTdGate
      return
    }

    if (this.editGateSelected !== -1) {
      this.adjustSpoolId() // Get rid of null possibility
      this.adjustTemperature() // Enter submits without blurring the field
    }
    const mapStr = this.generateMapString(this.editGateMap)
    this.sendGcode(`MMU_GATE_MAP MAP=${encodeGcodeParamValue(mapStr)} QUIET=1`)
    this.editGateTd.forEach((value, gate) => {
      const td = String(value ?? '').trim()
      if (td === String(this.initialGateTd[gate] ?? '')) return

      this.sendGcode(`MMU_GATE_MAP GATE=${gate} TD=${td} QUIET=1`)
    })
    this.close()
  }

  private generateMapString(gateMap: MmuGateDetails[]) {
    type GateDetails = {
      status: number
      spool_id: number | null
      material: string
      color: string
      name: string
      temp: number
      speed_override: number
      vendor?: string
    }

    const entries = gateMap.map(gate => {
      const details: GateDetails = {
        status: gate.status,
        spool_id: gate.spoolId ?? -1,
        material: gate.material ?? '',
        color: gate.color.replace(this.NO_FILAMENT_COLOR, '').replace('#', ''),
        name: gate.filamentName ?? '',
        temp: gate.temperature,
        speed_override: gate.speedOverride,
        vendor: this.hasVendor ? (gate.vendor ?? '') : undefined
      }

      return `${gate.index}: ${JSON.stringify(details)}`
    })

    return `{${entries.join(',')}}`
  }

  mounted() {
    document.addEventListener('keydown', this.handleEscapePress)
  }

  beforeDestroy() {
    document.removeEventListener('keydown', this.handleEscapePress)
  }
}
</script>

<style scoped>
.td1-swatch {
  display: inline-block;
  width: 18px;
  height: 18px;
  border: 1px solid #ffffff80;
  border-radius: 2px;
}

.small-font {
  font-size: 0.8em;
}

.no-spool {
  opacity: 0.3;
}

.spool-select-btn {
  display: inline-flex;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: none;
  cursor: pointer;
}

.fixed-area {
  min-height: 420px;
  position: relative;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.5s ease;
}

.fade-enter,
.fade-leave-to {
  opacity: 0;
}

.overlay-text {
  position: absolute;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}

.short-switch {
  padding-top: 0px;
  margin-top: 0px;
  margin-bottom: 2px;
}

.speed-slider-subheader {
  height: auto;
}

._slider-input {
  min-width: 5.2rem;
  max-width: 5.2rem;
  margin-left: 12px;
}

._slider-input :deep(.v-input__slot) {
  min-height: 1rem !important;
}

._slider-input :deep(.v-text-field__slot input) {
  padding-top: 4px;
  padding-bottom: 4px;
}

._slider-input :deep(.v-input__append-inner) {
  margin: auto -5px auto 0 !important;
}

.spoolman-btn {
  width: 160px;
  overflow: hidden;
  font-size: 0.8em;
}
.spoolman-btn .v-icon {
  margin-right: 4px;
}
</style>
