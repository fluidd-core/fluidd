<template>
  <div v-if="value.length">
    <v-divider />
    <v-card-text class="py-2">
      <div class="text-subtitle-2">
        {{ $t('app.general.label.print_start_options') }}
      </div>
      <v-switch
        v-for="option in value"
        :key="option.name"
        :input-value="option.value === 1"
        :label="option.label"
        hide-details
        @change="handleChange(option.name, $event)"
      />
    </v-card-text>
  </div>
</template>

<script lang="ts">
import { Component, Prop, Vue } from 'vue-property-decorator'
import type { PrintStartOption } from '@/util/print-start-options'

@Component({})
export default class AppPrintStartOptions extends Vue {
  @Prop({ type: Array, required: true })
  readonly value!: PrintStartOption[]

  handleChange(name: string, checked: boolean) {
    const options = this.value.map(option => {
      if (option.name !== name) return option

      return { ...option, value: checked ? 1 : 0 }
    })

    this.$emit('input', options)
  }
}
</script>
