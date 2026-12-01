<template>
  <div class="app-drag-icon">
    <v-icon :disabled="disabled"> $drag </v-icon>
    <div
      v-if="!disabled"
      class="app-drag-icon__handle"
    />
  </div>
</template>

<script lang="ts">
import { Component, Prop, Vue } from 'vue-property-decorator'

@Component({})
export default class AppDragIcon extends Vue {
  @Prop({ type: Boolean })
  readonly disabled?: boolean
}
</script>

<style lang="scss" scoped>
.app-drag-icon {
  display: inline-flex;
  position: relative;
  width: 24px;
  height: 24px;
  align-items: center;
  vertical-align: middle;
}

.app-drag-icon__handle {
  position: absolute;
  width: 34px;
  height: 34px;
  left: -12px;
  top: calc(50% - 24px);
  margin: 7px;
  border-radius: 50%;
  cursor: grab;
}

.app-draggable__chosen .app-drag-icon__handle {
  cursor: grabbing;
}
</style>
