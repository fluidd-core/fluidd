<template>
  <app-dialog
    :value="open"
    :title="title || $tc('app.general.label.confirm')"
    max-width="450"
    @input="close()"
  >
    <v-card-text class="text-body-1 py-3">
      <div class="d-flex align-center">
        <v-icon
          large
          class="mr-4"
          :color="type"
        >
          {{ `$${type}` }}
        </v-icon>
        <span class="text-pre-wrap text-break">{{ message }}</span>
      </div>
    </v-card-text>

    <template #actions>
      <v-spacer />
      <app-btn
        v-for="(button, index) in buttonsToShow"
        :key="`button:${button.text}`"
        ref="buttons"
        :color="button.color || (index === 0 && !isLastButton(index) ? 'warning' : 'primary')"
        :text="!isLastButton(index)"
        type="button"
        @click="close(button.value)"
      >
        {{ button.text }}
      </app-btn>
    </template>
  </app-dialog>
</template>

<script lang="ts">
import { Component, Prop, Ref, Vue } from 'vue-property-decorator'

export type ConfirmType = 'info' | 'success' | 'warning' | 'error'

export interface ConfirmButton<T extends string | boolean = string> {
  text: string
  /** Omit to resolve to `undefined`. */
  value?: T
  color?: string
}

@Component({})
export default class AppConfirmDialog extends Vue {
  @Prop({ type: String, required: true })
  readonly message!: string

  @Prop({ type: String })
  readonly title?: string

  @Prop({ type: String, default: 'warning' })
  readonly type!: ConfirmType

  @Prop({ type: Array })
  readonly buttons?: ConfirmButton<string | boolean>[]

  @Ref('buttons')
  readonly buttonRefs?: Vue[]

  open = true

  get buttonsToShow(): ConfirmButton<string | boolean>[] {
    return (
      this.buttons ?? [
        { text: this.$tc('app.general.btn.no'), value: false },
        { text: this.$tc('app.general.btn.yes'), value: true }
      ]
    )
  }

  mounted() {
    // Let v-dialog take the focus first, so it can restore it to the previous element on close
    setTimeout(() => {
      const element = this.buttonRefs?.[this.buttonsToShow.length - 1]?.$el

      if (element instanceof HTMLElement) {
        element.focus()
      }
    })
  }

  isLastButton(index: number) {
    return index === this.buttonsToShow.length - 1
  }

  close(value?: string | boolean) {
    if (this.open) {
      this.open = false
      this.$emit('close', value)
    }
  }
}
</script>
