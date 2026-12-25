<template>
  <v-slider
    v-bind="$attrs"
    class="app-slider"
    v-on="$listeners"
    @pointerdown.native="handlePointerDown"
  >
    <template
      v-if="$scopedSlots.prepend"
      #prepend
    >
      <slot name="prepend" />
    </template>
    <template
      v-if="$scopedSlots.append"
      #append
    >
      <slot name="append" />
    </template>
  </v-slider>
</template>

<script lang="ts">
import { Component, Vue } from 'vue-property-decorator'

@Component({
  inheritAttrs: false
})
export default class AppSlider extends Vue {
  // Keep VSlider's mouseup when released outside the window
  handlePointerDown(event: PointerEvent) {
    const target = event.target

    if (event.pointerType === 'mouse' && target instanceof Element && target.closest('.v-slider')) {
      target.setPointerCapture(event.pointerId)
    }
  }
}
</script>
