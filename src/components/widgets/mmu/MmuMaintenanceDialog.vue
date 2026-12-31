<template>
  <app-dialog
    v-model="open"
    width="600"
    title-shadow
    :fullscreen="isMobileViewport"
    :title="$t('app.mmu.title.mmu_maintenance')"
  >
    <v-card-subtitle>
      {{ $t('app.mmu.msg.maintenance_intro') }}
    </v-card-subtitle>

    <v-card-text>
      <v-row dense>
        <v-col class="col-6 d-flex justify-center align-center">
          <span class="settings-row-title">
            {{ $t('app.mmu.label.motor_sync') }}
          </span>
        </v-col>
        <v-col class="col-3 d-flex justify-center">
          <v-btn
            block
            small
            :disabled="!canSend || syncDrive"
            class="btn-small-text"
            color="secondary"
            @click="sendGcode('MMU_SYNC_GEAR_MOTOR SYNC=1', $waits.onMmuSyncGearMotor)"
          >
            <v-icon left> $mmuSync </v-icon>
            {{ $t('app.mmu.btn.sync') }}
          </v-btn>
        </v-col>
        <v-col class="col-3 d-flex justify-center">
          <v-btn
            block
            small
            :disabled="!canSend || !syncDrive"
            class="btn-small-text"
            color="secondary"
            @click="sendGcode('MMU_SYNC_GEAR_MOTOR SYNC=0', $waits.onMmuSyncGearMotor)"
          >
            <v-icon left> $mmuUnsync </v-icon>
            {{ $t('app.mmu.btn.unsync') }}
          </v-btn>
        </v-col>
      </v-row>
      <v-row dense>
        <v-col class="col-6 d-flex justify-center align-center">
          <span class="settings-row-title">
            {{ $t('app.mmu.label.extruder_only') }}
          </span>
        </v-col>
        <v-col class="col-3 d-flex justify-center">
          <v-btn
            block
            small
            :disabled="!canSend"
            class="btn-small-text"
            color="secondary"
            @click="sendGcode('MMU_LOAD EXTRUDER_ONLY=1', $waits.onMmuLoad)"
          >
            <v-icon left> $mmuLoad2 </v-icon>
            {{ $t('app.mmu.btn.load') }}
          </v-btn>
        </v-col>
        <v-col class="col-3 d-flex justify-center">
          <v-btn
            block
            small
            :disabled="!canSend"
            class="btn-small-text"
            color="secondary"
            @click="sendGcode('MMU_UNLOAD EXTRUDER_ONLY=1', $waits.onMmuUnload)"
          >
            <v-icon left> $mmuUnload2 </v-icon>
            {{ $t('app.mmu.btn.unload') }}
          </v-btn>
        </v-col>
      </v-row>

      <v-row dense>
        <v-col class="col-6 d-flex justify-center">
          <span class="settings-row-title">
            {{ $t('app.mmu.label.mmu_motors') }}
          </span>
        </v-col>
        <v-col class="col-3 d-flex justify-center">
          <v-btn
            block
            small
            :disabled="!canSend"
            class="btn-small-text"
            color="secondary"
            @click="sendGcode('MMU_MOTORS_ON UNIT=ALL', $waits.onMmuMotorsOn)"
          >
            <v-icon left> $mmuOn </v-icon>
            {{ $t('app.mmu.btn.on') }}
          </v-btn>
        </v-col>
        <v-col class="col-3 d-flex justify-center">
          <v-btn
            block
            small
            :disabled="!canSend"
            class="btn-small-text"
            color="secondary"
            @click="sendGcode('MMU_MOTORS_OFF UNIT=ALL', $waits.onMmuMotorsOff)"
          >
            <v-icon left> $mmuOff </v-icon>
            {{ $t('app.mmu.btn.off') }}
          </v-btn>
        </v-col>
      </v-row>

      <!-- PER MMU UNIT CUSTOM CONTROLS -->
      <div
        v-for="index in unitsWithControls"
        :key="'unit_' + index"
      >
        <v-row dense>
          <v-col
            cols="12"
            class="pt-6"
          >
            <span class="settings-row-subtitle">{{ unitDisplayName(index) }}</span>
            <v-divider class="mb-1" />
          </v-col>
        </v-row>

        <v-row
          v-if="['RotarySelector', 'ServoSelector'].includes(unitDetails(index).selectorType)"
          dense
        >
          <v-col
            cols="3"
            class="d-flex align-center"
          >
            <span class="settings-row-title">
              {{ $t('app.mmu.label.selector') }}
            </span>
          </v-col>
          <v-col class="col-9">
            <v-row dense>
              <v-col
                cols="4"
                class="d-flex align-center"
              >
                <v-btn
                  block
                  small
                  :disabled="!canSend"
                  class="btn-small-text"
                  color="secondary"
                  @click="homeUnit(index)"
                >
                  <v-icon left> $mmuHome </v-icon>
                  {{ $t('app.mmu.btn.home') }}
                </v-btn>
              </v-col>
              <v-col class="col-4 d-flex justify-center">
                <v-btn
                  block
                  small
                  :disabled="!canSend || !isActiveUnit(index) || grip === 'Gripped'"
                  class="btn-small-text"
                  color="secondary"
                  @click="sendGcode('MMU_GRIP', $waits.onMmuGrip)"
                >
                  <v-icon left> $mmuGrip </v-icon>
                  {{ $t('app.mmu.btn.grip') }}
                </v-btn>
              </v-col>
              <v-col class="col-4 d-flex justify-center">
                <v-btn
                  block
                  small
                  :disabled="!canSend || !isActiveUnit(index) || grip === 'Released'"
                  class="btn-small-text"
                  color="secondary"
                  @click="sendGcode('MMU_RELEASE', $waits.onMmuRelease)"
                >
                  <v-icon left> $mmuRelease </v-icon>
                  {{ $t('app.mmu.btn.release') }}
                </v-btn>
              </v-col>
            </v-row>
          </v-col>
        </v-row>

        <v-row
          v-else-if="isLinearSelector(index)"
          dense
        >
          <v-col
            cols="3"
            class="d-flex align-center"
          >
            <span class="settings-row-title">
              {{ $t('app.mmu.label.selector') }}
            </span>
          </v-col>
          <v-col class="col-9">
            <v-row dense>
              <v-col
                cols="3"
                class="d-flex align-center"
              >
                <v-btn
                  block
                  small
                  :disabled="!canSend"
                  class="btn-small-text"
                  color="secondary"
                  @click="homeUnit(index)"
                >
                  <v-icon left> $mmuHome2 </v-icon>
                  {{ $t('app.mmu.btn.home') }}
                </v-btn>
              </v-col>
              <v-col
                v-if="hasSelectorServo(index)"
                class="col-3 d-flex justify-center"
              >
                <v-btn
                  block
                  small
                  :disabled="!canSend || (isActiveUnit(index) && servo === 'Up')"
                  class="btn-small-text"
                  color="secondary"
                  @click="moveServo(index, 'up')"
                >
                  <v-icon left> $mmuUp </v-icon>
                  {{ $t('app.mmu.btn.up') }}
                </v-btn>
              </v-col>
              <v-col
                v-if="hasSelectorServo(index)"
                class="col-3 d-flex justify-center"
              >
                <v-btn
                  block
                  small
                  :disabled="!canSend || (isActiveUnit(index) && servo === 'Down')"
                  class="btn-small-text"
                  color="secondary"
                  @click="moveServo(index, 'down')"
                >
                  <v-icon left> $mmuDown </v-icon>
                  {{ $t('app.mmu.btn.down') }}
                </v-btn>
              </v-col>
              <v-col
                v-if="hasSelectorServo(index)"
                class="col-3 d-flex justify-center"
              >
                <v-btn
                  block
                  small
                  :disabled="!canSend || (isActiveUnit(index) && servo === 'Move')"
                  class="btn-small-text"
                  color="secondary"
                  @click="moveServo(index, 'move')"
                >
                  <v-icon left> $mmuMove </v-icon>
                  {{ $t('app.mmu.btn.move') }}
                </v-btn>
              </v-col>
            </v-row>
          </v-col>
        </v-row>
      </div>

      <v-row dense>
        <v-col
          cols="12"
          class="pt-10"
        >
          <span class="settings-row-subtitle">
            {{ $t('app.mmu.label.config') }}
          </span>
          <v-divider class="mb-6 mt-1" />
        </v-col>
      </v-row>

      <v-row
        v-for="leds in localLeds"
        :key="`leds_${leds.unit ?? 'all'}`"
        dense
      >
        <v-col
          cols="3"
          class="d-flex align-center"
        >
          <v-col class="d-flex flex-column pa-0 my-3">
            <span class="settings-row-title">
              {{ $t('app.mmu.label.leds') }}
            </span>
            <span
              v-if="leds.unit != null && numUnits > 1"
              class="settings-row-subtitle"
            >
              {{ unitDisplayName(leds.unit) }}
            </span>
            <v-switch
              v-model="leds.enable"
              :disabled="!ledsState(leds.unit)"
              :label="$t('app.mmu.label.enable')"
              hide-details
              class="short-switch"
            />
            <v-switch
              v-model="leds.animation"
              :disabled="!ledEffectModule(leds.unit)"
              :label="$t('app.mmu.label.animation')"
              hide-details
              class="short-switch"
            />
          </v-col>
        </v-col>
        <v-col cols="7">
          <v-row
            dense
            :class="{ 'disabled-row': !hasLedsOfType(leds.unit, 'entry') }"
          >
            <v-col class="col-4 d-flex justify-end align-center pr-6">
              {{ $t('app.mmu.label.entry') }}
            </v-col>
            <v-col class="col-8 d-flex align-center">
              <v-select
                v-model="leds.entryEffect"
                :items="LED_OPTIONS"
                :disabled="!hasLedsOfType(leds.unit, 'entry')"
                hide-details
                outlined
                dense
              />
            </v-col>
          </v-row>
          <v-row
            dense
            :class="{ 'disabled-row': !hasLedsOfType(leds.unit, 'exit') }"
          >
            <v-col class="col-4 d-flex justify-end align-center pr-6">
              {{ $t('app.mmu.label.exit') }}
            </v-col>
            <v-col class="col-8 d-flex align-center">
              <v-select
                v-model="leds.exitEffect"
                :items="LED_OPTIONS"
                :disabled="!hasLedsOfType(leds.unit, 'exit')"
                hide-details
                outlined
                dense
              />
            </v-col>
          </v-row>
          <v-row
            dense
            :class="{ 'disabled-row': !hasLedsOfType(leds.unit, 'status') }"
          >
            <v-col class="col-4 d-flex justify-end align-center pr-6">
              {{ $t('app.mmu.label.status') }}
            </v-col>
            <v-col class="col-8 d-flex align-center">
              <v-select
                v-model="leds.statusEffect"
                :items="LED_STATUS_OPTIONS"
                :disabled="!hasLedsOfType(leds.unit, 'status')"
                hide-details
                outlined
                dense
              />
            </v-col>
          </v-row>
        </v-col>
        <v-col
          cols="2"
          class="d-flex align-center justify-center"
        >
          <v-btn
            class="btn-no-text"
            color="secondary"
            :disabled="!canSend"
            :loading="hasWait($waits.onMmuLed)"
            @click="updateLeds(leds)"
          >
            <v-icon> $mmuUpdateLeds </v-icon>
          </v-btn>
        </v-col>
      </v-row>

      <v-row
        dense
        class="mt-4"
      >
        <v-col
          cols="3"
          class="d-flex align-center"
        >
          <span class="settings-row-title">
            {{ $t('app.mmu.label.ui_visual') }}
          </span>
        </v-col>
        <v-col cols="7">
          <v-row dense>
            <v-col class="col-4 d-flex justify-end align-center pr-6">
              {{ $t('app.mmu.label.extruder_tx') }}
            </v-col>
            <v-col class="col-8 d-flex align-center">
              <v-select
                v-model="localTMacroColor"
                :items="T_MACRO_COLOR_OPTIONS"
                hide-details
                outlined
                dense
              />
            </v-col>
          </v-row>
        </v-col>
      </v-row>
    </v-card-text>

    <template #actions>
      <v-spacer />
      <app-btn
        color="primary"
        @click="open = false"
      >
        {{ $t('app.mmu.label.ok') }}
      </app-btn>
    </template>
  </app-dialog>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins, VModel, Watch } from 'vue-property-decorator'
import BrowserMixin from '@/mixins/browser'
import MmuMixin from '@/mixins/mmu'
import StateMixin from '@/mixins/state'
import type { MmuLedSettings } from '@/types/mmu'
import { gcode, gcodeCommandBuilder } from '@/util/gcode-helpers'
import isKeyOf from '@/util/is-key-of'

const isOn = (value: boolean | string): boolean =>
  ['1', 'yes', 'true', 'on'].includes(`${value}`.toLowerCase())

@Component({})
export default class MmuMaintenanceDialog extends Mixins(BrowserMixin, StateMixin, MmuMixin) {
  @VModel({ required: true })
  open!: boolean

  private localLeds: MmuLedSettings[] = []
  private localTMacroColor: string = 'slicer'

  @Watch('open')
  onOpenChanged(newValue: boolean): void {
    if (newValue) {
      this.localLeds = this.ledSettings()
      this.localTMacroColor = this.configTMacroColor
    }
  }

  get unitsWithControls(): number[] {
    return this.unitArray.filter(
      index =>
        ['RotarySelector', 'ServoSelector'].includes(this.unitDetails(index).selectorType) ||
        this.isLinearSelector(index)
    )
  }

  get unitArray(): number[] {
    return Array.from({ length: this.numUnits }, (_, k) => k)
  }

  // Happy Hare 3.4 registers `mmu_leds unit<N>` but reports the display name as the unit name
  private unitLeds(unit: number): Klipper.MmuUnitLedsState | undefined {
    const printer = this.$typedState.printer.printer

    return printer[`mmu_leds ${this.unitDetails(unit).name}`] ?? printer[`mmu_leds unit${unit}`]
  }

  private ledsState(unit?: number): Klipper.MmuLedsState | Klipper.MmuUnitLedsState | undefined {
    return unit == null ? this.$typedState.printer.printer.mmu_leds : this.unitLeds(unit)
  }

  private ledSettings(): MmuLedSettings[] {
    const settings = this.unitArray.flatMap(unit => {
      const leds = this.unitLeds(unit)

      return leds
        ? [
            {
              unit,
              enable: isOn(leds.enabled),
              animation: isOn(leds.animation),
              entryEffect: String(leds.entry_effect),
              exitEffect: String(leds.exit_effect),
              statusEffect: String(leds.status_effect)
            }
          ]
        : []
    })

    return settings.length > 0
      ? settings
      : [
          {
            enable: this.macroVarsLedEnable,
            animation: this.macroVarsLedAnimation,
            entryEffect: this.macroVarsDefaultEntryEffect,
            exitEffect: this.macroVarsDefaultExitEffect,
            statusEffect: this.macroVarsDefaultStatusEffect
          }
        ]
  }

  private hasLedsOfType(unit: number | undefined, type: string): boolean {
    const leds = this.ledsState(unit)

    return leds != null && isKeyOf(type, leds) && typeof leds[type] === 'number' && leds[type] > 0
  }

  private ledEffectModule(unit?: number): boolean {
    const leds = this.ledsState(unit)

    return leds != null && ('led_effect_module' in leds ? leds.led_effect_module : true)
  }

  private isActiveUnit(unitIndex: number): boolean {
    return this.numUnits === 1 || unitIndex === this.unit
  }

  private isLinearSelector(unitIndex: number): boolean {
    return this.unitDetails(unitIndex).selectorType.startsWith('Linear')
  }

  private hasSelectorServo(unitIndex: number): boolean {
    const selectorType = this.unitDetails(unitIndex).selectorType

    if (selectorType === 'LinearSelector') return this.mmuState?.servo !== undefined

    return ['LinearServoSelector', 'LinearMultiGearServoSelector'].includes(selectorType)
  }

  private unitDisplayName(unitIndex: number): string {
    const name = this.unitDetails(unitIndex).name
    return `MMU #${unitIndex + 1} - ${name}`
  }

  private homeUnit(unitIndex: number) {
    this.sendGcode(gcode`MMU_HOME UNIT=${unitIndex}`, this.$waits.onMmuHome)
  }

  private moveServo(unitIndex: number, position: 'up' | 'down' | 'move') {
    this.sendGcode(gcode`MMU_SERVO UNIT=${unitIndex} POS=${position}`, this.$waits.onMmuServo)
  }

  private updateLeds(leds: MmuLedSettings) {
    const command = gcodeCommandBuilder('MMU_LED', {
      QUIET: 1,
      UNIT: leds.unit,
      ENABLE: leds.enable ? 1 : 0,
      ANIMATION: leds.animation ? 1 : 0,
      ENTRY_EFFECT: leds.entryEffect,
      EXIT_EFFECT: leds.exitEffect,
      STATUS_EFFECT: leds.statusEffect
    })
    this.sendGcode(command, this.$waits.onMmuLed)

    this.updateTMacroColor()
  }

  private updateTMacroColor() {
    const command = gcode`MMU_TEST_CONFIG QUIET=1 t_macro_color=${this.localTMacroColor}`
    this.sendGcode(command, this.$waits.onMmuTestConfig)
  }
}
</script>

<style scoped>
.settings-row-title {
  display: block;
  width: 100%;
  font-weight: bold;
}

.settings-row-subtitle {
  display: block;
  font-size: 0.8em;
  line-height: 1.3;
  margin-top: 3px;
}

.short-switch {
  padding-top: 4px;
  margin-top: 2px;
  margin-bottom: 4px;
}

:deep(.short-switch .v-label) {
  font-size: 0.8em;
}

.btn-small-text {
  font-size: 0.8em;
}

.btn-small-text .v-icon {
  margin-right: 4px;
}

.btn-no-text {
  height: 50% !important;
}

.btn-no-text .v-icon {
  margin-right: 0;
}

.disabled-row {
  opacity: 0.5;
}
</style>
