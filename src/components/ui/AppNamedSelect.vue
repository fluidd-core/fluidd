<template>
  <app-named-container
    :label="label"
    :disabled="disabled"
  >
    <template
      v-if="$scopedSlots.label"
      #label
    >
      <slot name="label" />
    </template>

    <v-select
      :value="inputValue"
      class="mt-0"
      :disabled="disabled || loading"
      :loading="loading"
      dense
      single-line
      outlined
      hide-details
      v-bind="$attrs"
      v-on="$listeners"
    >
      <template #prepend>
        <app-btn
          v-if="resetValue !== undefined"
          :disabled="disabled"
          style="margin-top: -4px"
          icon
          small
          @click="handleReset"
        >
          <v-icon small> $reset </v-icon>
        </app-btn>
      </template>
    </v-select>
  </app-named-container>
</template>

<script lang="ts">
import { Component, Prop, Vue, VModel } from 'vue-property-decorator'

@Component({
  inheritAttrs: false
})
export default class AppNamedSelect extends Vue {
  @VModel({})
  inputValue?: unknown

  @Prop({})
  readonly resetValue?: unknown

  @Prop({ type: String })
  readonly label?: string

  @Prop({ type: Boolean })
  readonly disabled?: boolean

  @Prop({ type: Boolean })
  readonly loading?: boolean

  handleReset() {
    if (this.resetValue !== undefined) {
      this.inputValue = this.resetValue

      this.$emit('change', this.resetValue)
    }
  }
}
</script>
