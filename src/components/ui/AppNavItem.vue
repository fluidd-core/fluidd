<template>
  <v-tooltip
    right
    :disabled="isMobileViewport"
  >
    <template #activator="{ attrs, on }">
      <v-list-item
        :to="{ name: to }"
        :exact="exact"
        link
        color="secondary"
        v-bind="attrs"
        v-on="on"
      >
        <v-list-item-icon>
          <v-icon>{{ icon }}</v-icon>
        </v-list-item-icon>

        <v-list-item-content>
          <v-list-item-title><slot /></v-list-item-title>
        </v-list-item-content>
      </v-list-item>
    </template>
    <span>
      <slot />
      <kbd
        v-if="accelerator && enableKeyboardShortcuts"
        class="ml-2"
        >{{ accelerator }}</kbd
      >
    </span>
  </v-tooltip>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'

import { Globals } from '@/globals'
import BrowserMixin from '@/mixins/browser'
import StateMixin from '@/mixins/state'
import { eventTargetIsContentEditable, keyboardEventToKeyboardShortcut } from '@/util/event-helpers'
import isKeyOf from '@/util/is-key-of'

@Component({})
export default class AppNavItem extends Mixins(StateMixin, BrowserMixin) {
  @Prop({ type: String })
  readonly title!: string

  @Prop({ type: String })
  readonly to!: string

  @Prop({ type: Boolean })
  readonly exact?: boolean

  @Prop({ type: String })
  readonly icon?: string

  get accelerator(): string | undefined {
    return isKeyOf(this.to, Globals.KEYBOARD_SHORTCUTS)
      ? Globals.KEYBOARD_SHORTCUTS[this.to]
      : undefined
  }

  get enableKeyboardShortcuts(): boolean {
    return this.$typedState.config.uiSettings.general.enableKeyboardShortcuts
  }

  handleKeyDown(event: KeyboardEvent) {
    if (!this.enableKeyboardShortcuts || !this.accelerator) {
      return
    }

    const shortcut = keyboardEventToKeyboardShortcut(event)

    if (
      shortcut === this.accelerator &&
      !eventTargetIsContentEditable(event) &&
      this.$route.name !== this.to
    ) {
      event.preventDefault()

      this.$router.push({ name: this.to })
    }
  }

  mounted() {
    window.addEventListener('keydown', this.handleKeyDown, false)
  }

  beforeDestroy() {
    window.removeEventListener('keydown', this.handleKeyDown)
  }
}
</script>
