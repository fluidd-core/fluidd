<template>
  <collapsable-card
    :title="title"
    icon="$mmu "
    draggable
    layout-path="dashboard.mmu-card"
  >
    <template #menu>
      <v-menu
        bottom
        left
        offset-y
        transition="slide-y-transition"
      >
        <template #activator="{ on, attrs, value }">
          <app-btn
            :disabled="!klippyReady || !enabled"
            v-bind="attrs"
            small
            class="me-1 my-1"
            v-on="on"
          >
            <v-icon
              small
              class="me-1"
            >
              $tools
            </v-icon>
            {{ $t('app.mmu.label.tools') }}
            <v-icon
              small
              class="ms-1"
              :class="{ 'rotate-180': value }"
            >
              $chevronDown
            </v-icon>
          </app-btn>
        </template>

        <v-list dense>
          <v-list-item @click="handleOpenEditTtgMapDialog">
            <v-list-item-icon>
              <v-icon left> $mmuEditTtgMap </v-icon>
            </v-list-item-icon>
            <v-list-item-content>
              <v-list-item-title>
                {{ $t('app.mmu.btn.edit_ttg_map') }}
              </v-list-item-title>
            </v-list-item-content>
          </v-list-item>

          <v-list-item @click="openEditGateMapDialog()">
            <v-list-item-icon>
              <v-icon left> $mmuEditGateMap </v-icon>
            </v-list-item-icon>
            <v-list-item-content>
              <v-list-item-title>
                {{ $t('app.mmu.btn.edit_gate_map') }}
              </v-list-item-title>
            </v-list-item-content>
          </v-list-item>

          <v-list-item
            :disabled="!canSend"
            @click="showRecoverStateDialog = true"
          >
            <v-list-item-icon>
              <v-icon left> $mmuRecoverState </v-icon>
            </v-list-item-icon>
            <v-list-item-content>
              <v-list-item-title>
                {{ $t('app.mmu.btn.recover_state') }}
              </v-list-item-title>
            </v-list-item-content>
          </v-list-item>

          <v-list-item
            :disabled="!canSend"
            @click="showMaintenanceDialog = true"
          >
            <v-list-item-icon>
              <v-icon left> $mmuMaintenance </v-icon>
            </v-list-item-icon>
            <v-list-item-content>
              <v-list-item-title>
                {{ $t('app.mmu.btn.mmu_maintenance') }}
              </v-list-item-title>
            </v-list-item-content>
          </v-list-item>

          <v-divider />

          <v-list-item @click="sendGcode('MMU_STATS SHOWCOUNTS=1', $waits.onMmuStats)">
            <v-list-item-icon>
              <app-icon
                left
                :loading="hasWait($waits.onMmuStats)"
              >
                $mmuPrintStats
              </app-icon>
            </v-list-item-icon>
            <v-list-item-content>
              <v-list-item-title>
                {{ $t('app.mmu.btn.print_stats') }}
              </v-list-item-title>
            </v-list-item-content>
          </v-list-item>

          <v-list-item
            :disabled="spoolmanSupport === 'off'"
            @click="handleSyncSpoolman()"
          >
            <v-list-item-icon>
              <app-icon
                left
                :loading="hasWait($waits.onMmuSpoolman)"
              >
                $mmuSyncSpoolman
              </app-icon>
            </v-list-item-icon>
            <v-list-item-content>
              <v-list-item-title>
                {{ $t('app.mmu.btn.sync_spoolman') }}
              </v-list-item-title>
            </v-list-item-content>
          </v-list-item>

          <v-list-item
            :disabled="!canSend"
            @click="sendGcode('MMU_CHECK_GATES', $waits.onMmuCheckGates)"
          >
            <v-list-item-icon>
              <app-icon
                left
                :loading="hasWait($waits.onMmuCheckGates)"
              >
                $mmuCheckAllGates
              </app-icon>
            </v-list-item-icon>
            <v-list-item-content>
              <v-list-item-title>
                {{ $t('app.mmu.btn.check_all_gates') }}
              </v-list-item-title>
            </v-list-item-content>
          </v-list-item>
        </v-list>
      </v-menu>

      <mmu-settings />
    </template>

    <div
      v-if="hasMmu"
      :class="{ 'mmu-disabled': !klippyReady || !enabled }"
    >
      <v-container
        fluid
        pa-2
      >
        <v-row align="start">
          <mmu-machine
            @select-gate="selectGate"
            @edit-filament="editFilament"
          />
        </v-row>
        <v-row align="start">
          <v-col
            :cols="col1Size"
            class="pt-0 d-flex flex-column align-center justify-center"
          >
            <div class="text--disabled smaller-font">
              {{ toolchangeText }}
            </div>
            <mmu-filament-status />
            <template v-if="showClogDetection">
              <div class="text-center">
                <mmu-clog-meter
                  v-if="hasEncoder"
                  width="40%"
                />
                <mmu-flowguard-meter
                  v-if="hasSyncFeedback"
                  width="40%"
                />
                <div class="text--disabled body-1">
                  {{ $t('app.mmu.label.clog_tangle_detection') }}
                </div>
              </div>
            </template>
          </v-col>
          <v-col
            :cols="12 - col1Size"
            class="d-flex flex-column align-center justify-center"
          >
            <template v-if="showDetails">
              <v-row
                class="pb-3 pt-0"
                style="align-self: flex-start; width: 100%"
              >
                <v-col class="pa-0">
                  <mmu-gate-summary :gate-index="gate" />
                </v-col>
              </v-row>
            </template>
            <v-divider style="width: 100%" />
            <mmu-controls />
            <v-divider style="width: 100%" />
            <template v-if="showTtgMap">
              <mmu-ttg-map
                :start-y="20"
                width="75%"
                :map="ttgMap"
                :groups="endlessSpoolGroups"
                :selected-tool="tool"
                :selected-gate="gate"
                @click="handleOpenEditTtgMapDialog"
              />
              <div class="text--disabled">
                {{ $t('app.mmu.label.tool_mapping') }}
              </div>
            </template>
          </v-col>
        </v-row>
        <v-row>
          <v-divider />
        </v-row>
        <v-row v-if="reasonForPause">
          <v-col
            cols="auto"
            class="d-flex align-center justify-center"
          >
            <v-icon class="error-icon"> $mmuError </v-icon>
          </v-col>
          <v-col class="d-flex align-center">
            <div>
              <div class="text--secondary">
                <strong>{{ $t('app.mmu.label.last_error') }}</strong>
              </div>
              <div class="text--disabled smaller-font text-pre-wrap">{{ reasonForPause }}</div>
              <div
                v-if="pauseHint"
                class="text--secondary smaller-font text-pre-wrap mt-1"
                >{{ pauseHint }}</div
              >
            </div>
          </v-col>
        </v-row>
      </v-container>
    </div>

    <mmu-recover-state-dialog v-model="showRecoverStateDialog" />
    <mmu-maintenance-dialog v-model="showMaintenanceDialog" />
    <mmu-edit-gate-map-dialog
      v-model="showEditGateMapDialog"
      :initial-gate="initialEditGate"
      @close="initialEditGate = null"
    />
  </collapsable-card>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import MmuClogMeter from '@/components/widgets/mmu/MmuClogMeter.vue'
import MmuControls from '@/components/widgets/mmu/MmuControls.vue'
import MmuEditGateMapDialog from '@/components/widgets/mmu/MmuEditGateMapDialog.vue'
import MmuFilamentStatus from '@/components/widgets/mmu/MmuFilamentStatus.vue'
import MmuFlowguardMeter from '@/components/widgets/mmu/MmuFlowguardMeter.vue'
import MmuGateSummary from '@/components/widgets/mmu/MmuGateSummary.vue'
import MmuMachine from '@/components/widgets/mmu/MmuMachine.vue'
import MmuMaintenanceDialog from '@/components/widgets/mmu/MmuMaintenanceDialog.vue'
import MmuRecoverStateDialog from '@/components/widgets/mmu/MmuRecoverStateDialog.vue'
import MmuSettings from '@/components/widgets/mmu/MmuSettings.vue'
import MmuTtgMap from '@/components/widgets/mmu/MmuTtgMap.vue'
import MmuMixin from '@/mixins/mmu'
import StateMixin from '@/mixins/state'
import { gcode } from '@/util/gcode-helpers'

@Component({
  components: {
    MmuMachine,
    MmuFilamentStatus,
    MmuTtgMap,
    MmuControls,
    MmuGateSummary,
    MmuClogMeter,
    MmuFlowguardMeter,
    MmuSettings,
    MmuRecoverStateDialog,
    MmuEditGateMapDialog,
    MmuMaintenanceDialog
  }
})
export default class MmuCard extends Mixins(StateMixin, MmuMixin) {
  showRecoverStateDialog = false
  showEditGateMapDialog = false
  showMaintenanceDialog = false
  initialEditGate: number | null = null

  get col1Size(): number {
    if (this.$typedState.config.uiSettings.mmu.largeFilamentStatus) return 6
    return 5
  }

  get title(): string {
    const headline = this.$tc('app.mmu.title.headline')
    if (this.hasMmu && !this.enabled) {
      return `${headline} (disabled)`
    }
    return headline
  }

  get showClogDetection(): boolean {
    return (
      (this.hasEncoder || this.hasSyncFeedback) &&
      this.$typedState.config.uiSettings.mmu.showClogDetection
    )
  }

  get showTtgMap(): boolean {
    return this.$typedState.config.uiSettings.mmu.showTtgMap
  }

  get showDetails(): boolean {
    return this.$typedState.config.uiSettings.mmu.showDetails
  }

  handleSyncSpoolman() {
    this.sendGcode('MMU_SPOOLMAN REFRESH=1 QUIET=1', this.$waits.onMmuSpoolman)
  }

  handleOpenEditTtgMapDialog() {
    this.$typedCommit('mmu/setDialogState', {
      show: true
    })
  }

  get hasSyncFeedback(): boolean {
    return (
      this.hasFilamentCompressionSensor ||
      this.hasFilamentTensionSensor ||
      this.hasFilamentProportionalSensor
    )
  }

  get hasFilamentProportionalSensor(): boolean {
    return this.hasSensor('filament_proportional')
  }

  get hasFilamentCompressionSensor(): boolean {
    return this.hasSensor('filament_compression')
  }

  get hasFilamentTensionSensor(): boolean {
    return this.hasSensor('filament_tension')
  }

  private hasSensor(sensorName: string): boolean {
    return sensorName in this.sensors
  }

  openEditGateMapDialog(gate?: number | null) {
    this.initialEditGate = typeof gate === 'number' ? gate : null
    this.showEditGateMapDialog = true
  }

  private selectGate(gate: number) {
    if (gate === this.TOOL_GATE_BYPASS) {
      this.sendGcode('MMU_SELECT BYPASS=1', this.$waits.onMmuSelect)
      return
    }

    this.sendGcode(gcode`MMU_SELECT GATE=${gate}`, this.$waits.onMmuSelect)
  }

  private editFilament(gate: number) {
    this.openEditGateMapDialog(gate)
  }
}
</script>

<style scoped>
.mmu-disabled {
  pointer-events: none !important;
  opacity: 0.5 !important;
}

.error-icon {
  color: red;
}

.smaller-font {
  font-size: 0.8em;
  min-height: 1em;
  line-height: 1em;
}
</style>
