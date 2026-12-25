<template>
  <collapsable-card
    :title="$tc('app.spoolman.title.spoolman')"
    icon="$filament"
    draggable
    layout-path="dashboard.spoolman-card"
  >
    <template #menu>
      <app-btn
        v-if="!klippyReady || !targetableMacros.length"
        small
        class="me-1 my-1"
        :disabled="!isConnected"
        @click="handleSelectSpool"
      >
        {{ $t('app.spoolman.label.change_spool') }}
      </app-btn>

      <v-menu
        v-else
        bottom
        left
        offset-y
        transition="slide-y-transition"
        min-width="150"
      >
        <template #activator="{ on, attrs, value }">
          <app-btn
            v-bind="attrs"
            small
            class="me-1 my-1"
            :disabled="!isConnected"
            v-on="on"
          >
            {{ $t('app.spoolman.label.change_spool') }}
            <v-icon
              small
              class="ml-1"
              :class="{ 'rotate-180': value }"
            >
              $chevronDown
            </v-icon>
          </app-btn>
        </template>

        <v-list dense>
          <v-list-item @click="handleSelectSpool">
            <v-list-item-content>
              <v-list-item-title>
                {{ $t('app.spoolman.label.active_spool') }}
              </v-list-item-title>
            </v-list-item-content>

            <v-list-item-icon v-if="activeSpool">
              <app-spool-icon
                :colors="activeSpool.filament.colors"
                :multi-color-direction="activeSpool.filament.multi_color_direction"
              />
            </v-list-item-icon>
          </v-list-item>

          <v-divider />

          <template v-for="macro of targetableMacros">
            <v-list-item
              :key="macro.name"
              :class="{
                primary: macro.variables?.active
              }"
              @click="handleSelectSpool(macro)"
            >
              <v-list-item-content>
                <v-list-item-title>
                  {{ macro.name.toUpperCase() }}
                </v-list-item-title>
              </v-list-item-content>

              <v-list-item-icon v-if="macro.variables.spool_id">
                <app-spool-icon
                  :colors="getSpoolById(macro.variables.spool_id)?.filament.colors"
                  :multi-color-direction="
                    getSpoolById(macro.variables.spool_id)?.filament.multi_color_direction
                  "
                />
              </v-list-item-icon>
            </v-list-item>
          </template>
        </v-list>
      </v-menu>
    </template>

    <v-progress-linear
      v-if="activeSpool && $vuetify.breakpoint.lgAndDown"
      :value="activeSpool.progress"
      :height="6"
      :color="getSpoolColor(activeSpool)"
    />

    <v-card-text>
      <v-alert
        v-if="socketDiagnosticMessage"
        type="warning"
        dense
        text
      >
        {{ socketDiagnosticMessage }}
      </v-alert>

      <v-row v-if="activeSpool">
        <v-col
          v-for="fields in selectedCardFields"
          :key="`spoolman-card-col-${fields.join(',')}`"
          align-self="center"
        >
          <template v-for="field in fields">
            <status-label
              :key="`spoolman-card-${field}`"
              :label="getFieldLabel(field)"
              :label-width="86"
            >
              <template v-if="field === 'remaining_weight'">
                <span v-if="remainingFilamentUnit === 'weight'">
                  {{ getFormattedField('remaining_weight') }}
                  <small>/ {{ getFormattedField('initial_weight') }}</small>
                </span>
                <span v-else-if="remainingFilamentUnit === 'length'">
                  {{ getFormattedField('remaining_length') }}
                  <small>/ {{ getFormattedField('initial_length') }}</small>
                </span>
              </template>

              <template v-else-if="field === 'used_weight'">
                <span v-if="remainingFilamentUnit === 'weight'">
                  {{ getFormattedField('used_weight') }}
                  <small>/ {{ getFormattedField('initial_weight') }}</small>
                </span>
                <span v-else-if="remainingFilamentUnit === 'length'">
                  {{ getFormattedField('used_length') }}
                  <small>/ {{ getFormattedField('initial_length') }}</small>
                </span>
              </template>

              <template v-else-if="getTooltipField(field) != null">
                <v-tooltip bottom>
                  <template #activator="{ on, attrs }">
                    <span
                      v-bind="attrs"
                      v-on="on"
                    >
                      {{ getFormattedField(field) }}
                    </span>
                  </template>

                  {{ getTooltipField(field) }}
                </v-tooltip>
              </template>

              <span v-else>{{ getFormattedField(field) }}</span>
            </status-label>
          </template>
        </v-col>

        <v-col
          v-if="$vuetify.breakpoint.xl"
          cols="auto"
          align-self="center"
          class="pa-0"
        >
          <v-progress-circular
            :rotate="-90"
            :size="102"
            :width="7"
            :value="activeSpool.progress"
            color="primary"
            class="mr-4 flex-column"
          >
            <app-spool-icon
              :colors="activeSpool.filament.colors"
              :multi-color-direction="activeSpool.filament.multi_color_direction"
              :size="100"
            />
          </v-progress-circular>
        </v-col>
      </v-row>

      <v-alert
        v-else-if="isConnected"
        type="info"
        dense
        text
        class="mb-0"
      >
        {{ $t('app.spoolman.msg.tracking_inactive') }}
      </v-alert>

      <v-row v-else>
        <v-col>
          <v-alert
            type="warning"
            dense
            text
            class="mb-0"
          >
            {{ $t('app.spoolman.msg.not_connected') }}
          </v-alert>
        </v-col>
      </v-row>
    </v-card-text>

    <template
      v-if="activeSpool"
      #collapsed-content
    >
      <v-progress-linear
        :value="activeSpool.progress"
        :height="6"
        :color="getSpoolColor(activeSpool)"
      />
    </template>
  </collapsable-card>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import StatusLabel from '@/components/widgets/status/StatusLabel.vue'
import StateMixin from '@/mixins/state'
import type { SpoolmanRemainingFilamentUnit } from '@/store/config/types'
import type { Macro } from '@/store/macros/types'
import type { Spool } from '@/store/spoolman/types'

type MacroWithSpoolId = Macro & {
  variables: Record<string, unknown> & {
    spool_id: number | null
  }
}

@Component({
  components: { StatusLabel }
})
export default class SpoolmanCard extends Mixins(StateMixin) {
  handleSelectSpool(targetMacro?: Macro) {
    this.$typedCommit('spoolman/setDialogState', {
      show: true,
      targetMacro: targetMacro?.name
    })
  }

  get selectedCardFields(): string[][] {
    const fields = this.$typedState.config.uiSettings.spoolman.selectedCardFields
    const columnCount = fields.length > 1 ? 2 : 1
    const elementsPerColumn = Math.ceil(fields.length / columnCount)
    return Array.from({ length: columnCount }, (_, i) =>
      fields.slice(i * elementsPerColumn, (i + 1) * elementsPerColumn)
    )
  }

  get activeSpool(): Spool | undefined {
    if (!this.isConnected) return undefined
    return this.$typedGetters['spoolman/getActiveSpool']
  }

  get currency(): string | null {
    return this.$typedState.spoolman.currency
  }

  get isConnected(): boolean {
    return this.$typedState.spoolman.connected
  }

  get socketDiagnosticMessage(): string | null {
    const diagnostic = this.$typedState.spoolman.socketDiagnostic

    if (!this.isConnected || !diagnostic) return null

    switch (diagnostic) {
      case 'mixed-content':
        return this.$t('app.spoolman.msg.live_updates.mixed_content').toString()

      case 'cors':
        return this.$t('app.spoolman.msg.live_updates.cors').toString()

      case 'unreachable':
        return this.$t('app.spoolman.msg.live_updates.unreachable').toString()

      case 'reachable':
      case 'host-not-allowed':
      case 'unexpected-response':
        return this.$t('app.spoolman.msg.live_updates.failed').toString()

      case 'auth-proxy':
        return this.$t('app.spoolman.msg.live_updates.auth_proxy').toString()

      case 'cancelled':
        return null
    }
  }

  get targetableMacros() {
    const macros: Macro[] = this.$typedGetters['macros/getMacros']

    return macros
      .filter(
        (macro): macro is MacroWithSpoolId =>
          macro.variables != null && 'spool_id' in macro.variables
      )
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  }

  get remainingFilamentUnit(): SpoolmanRemainingFilamentUnit {
    return this.$typedState.config.uiSettings.spoolman.remainingFilamentUnit
  }

  getSpoolById(id: number): Spool | undefined {
    return this.$typedGetters['spoolman/getSpoolById'](id)
  }

  getSpoolColor(spool?: Spool) {
    return spool?.filament.colors?.[0] ?? (this.$vuetify.theme.dark ? '#fff' : '#000')
  }

  getFieldLabel(field: string) {
    switch (field) {
      case 'remaining_weight':
        return this.$t('app.spoolman.label.remaining')

      case 'used_weight':
        return this.$t('app.spoolman.label.used')

      default:
        return this.$t(`app.spoolman.label.${field}`)
    }
  }

  getFormattedField(field: string) {
    if (!this.activeSpool) return '-'

    switch (field) {
      case 'vendor':
        return this.activeSpool.filament.vendor?.name || '-'

      case 'filament_name':
        return this.activeSpool.filament.name

      case 'material':
        return this.activeSpool.filament.material || '-'

      case 'first_used':
        return this.activeSpool.first_used
          ? this.$filters.formatRelativeTimeToNow(this.activeSpool.first_used)
          : this.$tc('app.setting.label.never')

      case 'last_used':
        return this.activeSpool.last_used
          ? this.$filters.formatRelativeTimeToNow(this.activeSpool.last_used)
          : this.$tc('app.setting.label.never')

      case 'price':
        return this.activeSpool.price != null
          ? this.$filters.getReadableCurrencyString(this.activeSpool.price, this.currency ?? '')
          : '-'

      case 'density':
        return this.activeSpool.filament.density || '-'

      case 'diameter':
        return this.activeSpool.filament.diameter
          ? this.$filters.getReadableLengthString(this.activeSpool.filament.diameter)
          : '-'

      case 'extruder_temp':
        return this.activeSpool.filament.settings_extruder_temp || '-'

      case 'bed_temp':
        return this.activeSpool.filament.settings_bed_temp || '-'

      case 'remaining_weight':
        return this.activeSpool.remaining_weight != null
          ? this.$filters.getReadableWeightString(this.activeSpool.remaining_weight)
          : '-'

      case 'remaining_length':
        return this.activeSpool.remaining_length != null
          ? this.$filters.getReadableLengthString(this.activeSpool.remaining_length)
          : '-'

      case 'used_weight':
        return this.activeSpool.used_weight != null
          ? this.$filters.getReadableWeightString(this.activeSpool.used_weight)
          : '-'

      case 'used_length':
        return this.activeSpool.used_length != null
          ? this.$filters.getReadableLengthString(this.activeSpool.used_length)
          : '-'

      case 'initial_weight':
        return this.activeSpool.initial_weight != null
          ? this.$filters.getReadableWeightString(this.activeSpool.initial_weight)
          : '-'

      case 'initial_length':
        return this.activeSpool.initial_length != null
          ? this.$filters.getReadableLengthString(this.activeSpool.initial_length)
          : '-'

      default:
        return this.activeSpool[field as keyof Spool] || '-'
    }
  }

  getTooltipField(field: string) {
    if (!this.activeSpool) return null

    switch (field) {
      case 'first_used':
        return this.activeSpool.first_used
          ? this.$filters.formatDateTime(this.activeSpool.first_used)
          : null

      case 'last_used':
        return this.activeSpool.last_used
          ? this.$filters.formatDateTime(this.activeSpool.last_used)
          : null

      default:
        return null
    }
  }
}
</script>
