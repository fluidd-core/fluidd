<template>
  <v-slider
    v-bind="$attrs"
    class="app-slider"
    v-on="$listeners"
    @pointerdown.native="handlePointerDown"
  >
    <template
      v-for="(_, name) in $scopedSlots"
      #[name]="data"
    >
      <slot
        :name="name"
        v-bind="data"
      />
    </template>
  </v-slider>
</template>

<script lang="ts">
import { Component, Vue } from 'vue-property-decorator'

@Component({
  inheritAttrs: false
})
export default class AppSlider extends Vue {
  // Keeps the mouseup VSlider waits for when released outside the window
  handlePointerDown(event: PointerEvent) {
    const target = event.target

    if (
      event.pointerType === 'mouse' &&
      target instanceof Element &&
      target.closest('.v-slider') != null
    ) {
      target.setPointerCapture(event.pointerId)
    }
  }
}
</script>
