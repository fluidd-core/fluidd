<template>
  <v-overlay
    class="app-drag-overlay"
    :opacity="0.85"
    v-bind="$attrs"
    v-on="$listeners"
  >
    <v-container>
      <v-row
        class="fill-height"
        align-content="center"
        justify="center"
        no-gutters
      >
        <v-col
          class="text-h6 font-weight-light text-center"
          cols="12"
          sm="6"
        >
          <v-icon
            x-large
            class="mr-1"
          >
            {{ icon }}
          </v-icon>
          <span v-safe-html="message" />
        </v-col>
      </v-row>
    </v-container>
  </v-overlay>
</template>

<script lang="ts">
import { Component, Prop, Vue } from 'vue-property-decorator'

@Component({
  inheritAttrs: false
})
export default class AppDragOverlay extends Vue {
  @Prop({ type: String, required: true })
  readonly message!: string

  @Prop({ type: String, required: true })
  readonly icon!: string
}
</script>

<style lang="scss" scoped>
@import 'vuetify/src/styles/styles.sass';

.app-drag-overlay.v-overlay--active {
  border: dashed 3px map-get($grey, 'darken-2');
  pointer-events: none !important;
}

.app-drag-overlay :deep(.v-overlay__content) {
  width: 100%;
}
</style>
