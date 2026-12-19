<template>
  <app-dialog
    :value="open"
    :title="$t('app.general.btn.print')"
    :save-button-text="$t('app.general.btn.print')"
    max-width="450"
    @input="close()"
    @save="close(options)"
  >
    <v-card-text class="text-body-2 py-3 text-break">
      {{ filename }}
    </v-card-text>
    <app-print-start-options v-model="options" />
  </app-dialog>
</template>

<script lang="ts">
import { Component, Prop, Vue } from 'vue-property-decorator'
import type { PrintStartOption } from '@/util/print-start-options'

@Component({})
export default class AppPrintStartDialog extends Vue {
  @Prop({ type: String, required: true })
  readonly filename!: string

  @Prop({ type: Array, required: true })
  readonly initialOptions!: PrintStartOption[]

  open = true
  options: PrintStartOption[] = []

  created() {
    this.options = this.initialOptions.map(option => ({ ...option }))
  }

  close(options?: PrintStartOption[]) {
    if (this.open) {
      this.open = false
      this.$emit('close', options)
    }
  }
}
</script>
