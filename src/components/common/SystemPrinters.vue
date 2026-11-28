<template>
  <v-list dense>
    <v-subheader>{{ $t('app.general.label.printers') }}</v-subheader>

    <template v-for="instance in instances">
      <v-list-item
        :key="instance.apiUrl"
        class="instance-item"
        :class="{ 'v-item--active v-list-item--active': instance.active }"
        @click.stop="activateInstance(instance)"
      >
        <v-list-item-content>
          <v-list-item-title>
            {{ instance.name }}<br />
            <small>{{ instance.apiUrl }}</small>
          </v-list-item-title>
        </v-list-item-content>
        <v-list-item-action v-if="!instance.active">
          <app-btn
            icon
            @click.stop="removeInstance(instance)"
          >
            <v-icon dense> $delete </v-icon>
          </app-btn>
        </v-list-item-action>
      </v-list-item>
    </template>

    <v-list-item @click="addInstanceDialog()">
      <v-list-item-icon>
        <v-icon>$plus</v-icon>
      </v-list-item-icon>
      <v-list-item-content>
        <v-list-item-title class="text-wrap">
          {{ $t('app.general.btn.add_printer') }}
        </v-list-item-title>
      </v-list-item-content>
    </v-list-item>

    <add-instance-dialog
      v-if="instanceDialogOpen"
      v-model="instanceDialogOpen"
      @resolve="activateInstance"
    />

    <v-divider />
  </v-list>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import { appInit } from '@/init'
import StateMixin from '@/mixins/state'
import type { InstanceConfig } from '@/store/config/types'

@Component({})
export default class SystemPrinters extends Mixins(StateMixin) {
  instanceDialogOpen = false

  get instanceName(): string {
    return this.$typedState.config.uiSettings.general.instanceName
  }

  get instances(): InstanceConfig[] {
    return this.$typedGetters['config/getInstances']
  }

  @Watch('socketInitializing')
  onSocketInitializingChanged(value: boolean) {
    if (!value && this.$typedState.config.apiUrl === '') {
      this.instanceDialogOpen = true
    }
  }

  async removeInstance(instance: InstanceConfig) {
    const result = await this.$confirm(
      this.$t('app.general.simple_form.msg.confirm_remove_printer', {
        name: instance.name
      }).toString(),
      { title: this.$tc('app.general.label.confirm'), color: 'card-heading', icon: '$error' }
    )

    if (result) {
      this.$typedDispatch('config/removeInstance', instance)
    }
  }

  addInstanceDialog() {
    this.instanceDialogOpen = true
  }

  async activateInstance(instance: InstanceConfig) {
    // Close the drawer
    this.$emit('click')
    if (!instance.active) {
      // Re-init the app.
      await appInit(instance, this.$typedState.config.hostConfig)
    }
  }
}
</script>

<style lang="scss" scoped>
@import 'vuetify/src/styles/styles.sass';

.instance-item .v-list-item__action {
  margin: 6px -6px 6px 0;
}

// The active printer gets a subtle highlight, at the theme's hover opacity
@include theme(v-list-item) using ($material) {
  &.v-list-item--active::before {
    opacity: map-deep-get($material, 'states', 'hover');
  }
}
</style>
