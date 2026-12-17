<template>
  <v-form
    ref="form"
    class="flex"
    @submit.prevent="handleSubmit"
  >
    <v-text-field
      v-bind="$attrs"
      v-model="currentValue"
      class="app-text-field"
      :class="{
        'v-input--width-small': small,
        'v-input--width-x-small': xSmall
      }"
      v-on="filteredListeners"
      @change="handleChange"
      @focus="handleFocus"
      @blur="handleBlur"
    >
      <template
        v-if="$scopedSlots.prepend"
        #prepend
      >
        <slot name="prepend" />
      </template>
      <template
        v-if="$scopedSlots['append-outer']"
        #append-outer
      >
        <slot name="append-outer" />
      </template>
    </v-text-field>
  </v-form>
</template>

<script lang="ts">
import { Component, Vue, VModel, Watch, Ref, Prop } from 'vue-property-decorator'
import type { VForm } from 'vuetify/lib'

@Component({
  inheritAttrs: false
})
export default class AppTextField extends Vue {
  @VModel()
  inputValue!: unknown

  @Prop({ type: Boolean })
  readonly small?: boolean

  @Prop({ type: Boolean })
  readonly xSmall?: boolean

  @Prop({ type: Boolean, default: true })
  readonly submitOnEnter?: boolean

  @Prop({ type: Boolean })
  readonly submitOnChange?: boolean

  @Ref('form')
  readonly form!: VForm

  @Watch('value')
  onValue(value: unknown) {
    if (!this.hasFocus) {
      this.currentValue = value
    }
  }

  currentValue: unknown = ''
  hasFocus = false

  get filteredListeners() {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { focus, blur, change, ...listeners } = this.$listeners

    return listeners
  }

  handleSubmit() {
    if (this.submitOnEnter && !this.submitOnChange && this.form.validate()) {
      this.$emit('submit', this.currentValue)
    }
  }

  handleChange() {
    this.$emit('change', this.currentValue)

    if (this.submitOnChange && this.form.validate()) {
      this.$emit('submit', this.currentValue)
    }
  }

  handleFocus(event: FocusEvent) {
    this.hasFocus = true

    if (event.target instanceof HTMLInputElement) {
      event.target.select()

      this.$emit('focus', event)
    }
  }

  handleBlur(event: FocusEvent) {
    this.currentValue = this.inputValue

    this.hasFocus = false

    this.$emit('blur', event)
  }

  mounted() {
    this.currentValue = this.inputValue
  }
}
</script>
