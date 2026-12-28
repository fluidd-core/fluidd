<template>
  <app-dialog
    v-model="open"
    :title="$t('app.general.label.add_side_tab')"
    max-width="400"
    @save="handleSave"
  >
    <v-text-field
      v-model="title"
      :label="$t('app.general.label.side_tab_title')"
      autofocus
      @keyup.enter="handleSave"
    />

    <v-select
      v-model="icon"
      :items="iconOptions"
      :label="$t('app.general.label.side_tab_icon')"
      item-text="label"
      item-value="value"
    >
      <template #selection="{ item }">
        <v-icon
          left
          small
        >
          {{ item.value }}
        </v-icon>
        {{ item.label }}
      </template>
      <template #item="{ item }">
        <v-list-item-icon>
          <v-icon>{{ item.value }}</v-icon>
        </v-list-item-icon>
        <v-list-item-content>
          <v-list-item-title>{{ item.label }}</v-list-item-title>
        </v-list-item-content>
      </template>
    </v-select>
  </app-dialog>
</template>

<script lang="ts">
import { consola } from 'consola'
import { Component, Mixins, VModel } from 'vue-property-decorator'

import StateMixin from '@/mixins/state'

@Component({})
export default class AddDashboardSideTabDialog extends Mixins(StateMixin) {
  @VModel({ type: Boolean })
  open?: boolean

  title = ''
  icon = '$tools'

  iconOptions = [
    { value: '$tools', label: 'Tools' },
    { value: '$cubeScan', label: 'Preview' },
    { value: '$files', label: 'Files' },
    { value: '$chart', label: 'Chart' },
    { value: '$cog', label: 'Settings' }
  ]

  saving = false

  async handleSave() {
    const trimmed = this.title.trim()

    if (!trimmed || this.saving) {
      return
    }

    this.saving = true
    try {
      const id = await this.$typedDispatch('config/addDashboardSideTab', {
        title: trimmed,
        icon: this.icon
      })

      this.title = ''
      this.icon = '$tools'
      this.open = false

      this.$router.push({ name: 'dashboard_tab', params: { sideTabId: id } })
    } catch (error) {
      consola.error('[AddDashboardSideTabDialog] Failed to save dashboard side tab', error)
    } finally {
      this.saving = false
    }
  }
}
</script>
