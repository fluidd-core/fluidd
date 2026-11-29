<template>
  <span
    class="app-icon"
    :class="{
      'app-icon--loading': loading
    }"
  >
    <v-icon
      v-bind="$attrs"
      class="app-icon__icon"
      :color="color"
      :disabled="disabled"
      :dark="dark"
      :light="light"
      :dense="dense"
      :left="left"
      :right="right"
      :x-small="xSmall"
      :small="small"
      :large="large"
      :x-large="xLarge"
      v-on="$listeners"
    >
      <slot />
    </v-icon>
    <span
      v-if="loading"
      class="v-icon app-icon__loader"
      :class="{
        'v-icon--left': left,
        'v-icon--right': right,
        'v-icon--disabled': disabled,
        'theme--dark': isDark,
        'theme--light': !isDark
      }"
    >
      <!-- Matches the ring of $radioOff: 20px diameter, 2px stroke on a 24px icon -->
      <v-progress-circular
        indeterminate
        :size="20"
        :width="2"
        :color="color"
      />
    </span>
  </span>
</template>

<script lang="ts">
import { Component, Prop, Vue } from 'vue-property-decorator'

// A v-icon with a loading state, for standalone icons (list items, menus, cards).
// Not for use inside buttons: use the button's own loading state (`<app-btn :loading>`) instead.
@Component({
  inheritAttrs: false
})
export default class AppIcon extends Vue {
  @Prop({ type: Boolean })
  readonly loading?: boolean

  @Prop({ type: String })
  readonly color?: string

  @Prop({ type: Boolean })
  readonly disabled?: boolean

  @Prop({ type: Boolean })
  readonly dark?: boolean

  @Prop({ type: Boolean })
  readonly light?: boolean

  @Prop({ type: Boolean })
  readonly dense?: boolean

  @Prop({ type: Boolean })
  readonly left?: boolean

  @Prop({ type: Boolean })
  readonly right?: boolean

  @Prop({ type: Boolean })
  readonly xSmall?: boolean

  @Prop({ type: Boolean })
  readonly small?: boolean

  @Prop({ type: Boolean })
  readonly large?: boolean

  @Prop({ type: Boolean })
  readonly xLarge?: boolean

  get isDark(): boolean {
    if (this.dark) return true
    if (this.light) return false

    return this.$vuetify.theme.dark
  }
}
</script>

<style lang="scss" scoped>
@import 'vuetify/src/components/VBtn/variables';

// Mirrors VBtn: the icon stays rendered and the spinner overlays it, so the icon
// hides instantly when loading starts and fades back in when it ends
.app-icon {
  display: inline-flex;
  position: relative;
  vertical-align: middle;
}

// Keeps VIcon's own transition (rotations, color changes), with VBtn's timing for the fade;
// the later opacity entry takes precedence over the "all" one
.app-icon .app-icon__icon {
  transition:
    $primary-transition,
    visibility 0s,
    opacity $btn-transition-duration $btn-transition-fn;
}

.app-icon--loading .app-icon__icon {
  opacity: 0;
  transition: none;
}

// Shares the icon's left/right margins, so it sits exactly over the icon
.app-icon .app-icon__loader {
  position: absolute;
  inset: 0;
}

// Scales the spinner with whatever size the icon ends up with (dense, small, large...);
// !important overrides the inline size set by v-progress-circular
.app-icon__loader .v-progress-circular {
  width: calc(100% * 20 / 24) !important;
  height: calc(100% * 20 / 24) !important;
}
</style>
