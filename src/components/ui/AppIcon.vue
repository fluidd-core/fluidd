<template>
  <span
    class="app-icon"
    :class="{
      'app-icon--loading': loading,
      'v-icon--left': left,
      'v-icon--right': right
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
        'v-icon--disabled': disabled,
        'theme--dark': isDark,
        'theme--light': !isDark
      }"
    >
      <v-progress-circular
        indeterminate
        :size="spinnerSize"
        :width="spinnerWidth"
        :color="color"
      />
    </span>
  </span>
</template>

<script lang="ts">
import { Component, Prop, Vue } from 'vue-property-decorator'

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

  // Mirrors VIcon sizing, so the spinner scales with the icon it covers
  get iconSize(): number {
    if (this.xSmall) return 12
    if (this.small) return 16
    if (this.large) return 36
    if (this.xLarge) return 40

    return this.dense ? 20 : 24
  }

  get isDark(): boolean {
    if (this.dark) return true
    if (this.light) return false

    return this.$vuetify.theme.dark
  }

  // Matches the ring of $radioOff: 20px diameter, 2px stroke on a 24px icon
  get spinnerSize(): number {
    return (this.iconSize * 20) / 24
  }

  get spinnerWidth(): number {
    return (this.iconSize * 2) / 24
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

.app-icon .app-icon__loader {
  position: absolute;
  inset: 0;
}
</style>
