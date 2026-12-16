<template>
  <v-slider
    v-bind="$attrs"
    class="app-slider"
    v-on="$listeners"
    @pointerdown.native="handlePointerDown"
  >
    <template
      v-for="(_, name) in $slots"
      #[name]
    >
      <slot :name="name" />
    </template>
    <template
      v-for="scopedName in getScopedOnlySlotNames()"
      #[scopedName]="data"
    >
      <slot
        :name="scopedName"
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
  // VInput reads prepend/append only from $slots
  getScopedOnlySlotNames() {
    return Object.keys(this.$scopedSlots).filter(name => !(name in this.$slots))
  }

  // Keep VSlider's mouseup when released outside the window
  handlePointerDown(event: PointerEvent) {
    const target = event.target

    if (event.pointerType === 'mouse' && target instanceof Element && target.closest('.v-slider')) {
      target.setPointerCapture(event.pointerId)
    }
  }
}
</script>
