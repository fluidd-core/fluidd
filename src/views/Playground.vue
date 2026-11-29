<template>
  <v-row :dense="$vuetify.breakpoint.smAndDown">
    <v-col cols="12">
      <v-expansion-panels
        v-model="openPanels"
        multiple
      >
        <v-expansion-panel>
          <v-expansion-panel-header>Icons</v-expansion-panel-header>
          <v-expansion-panel-content>
            <v-tooltip
              v-for="icon in icons"
              :key="icon"
              top
            >
              <template #activator="{ attrs, on }">
                <v-icon
                  v-bind="attrs"
                  class="ma-2 d-inline-block"
                  v-on="on"
                >
                  ${{ icon }}
                </v-icon>
              </template>
              {{ icon }}
            </v-tooltip>
          </v-expansion-panel-content>
        </v-expansion-panel>

        <v-expansion-panel>
          <v-expansion-panel-header>Colors</v-expansion-panel-header>
          <v-expansion-panel-content>
            <div
              v-for="(colors, list) in $colorset.lists"
              :key="`colors::${list}`"
            >
              <v-subheader class="px-0">{{ list }}</v-subheader>
              <v-tooltip
                v-for="{ color } in colors"
                :key="color"
                top
              >
                <template #activator="{ attrs, on }">
                  <v-card
                    v-bind="attrs"
                    class="ma-2 d-inline-block"
                    :style="{
                      backgroundColor: color,
                      width: '100px',
                      height: '100px'
                    }"
                    v-on="on"
                  />
                </template>
                {{ color }}
              </v-tooltip>
            </div>
          </v-expansion-panel-content>
        </v-expansion-panel>
      </v-expansion-panels>
    </v-col>
  </v-row>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import { Icons as AllIcons } from '@/globals'
import StateMixin from '@/mixins/state'

@Component({})
export default class Playground extends Mixins(StateMixin) {
  // Both panels (Icons, Colors) start expanded
  openPanels: number[] = [0, 1]

  get icons() {
    return Object.keys(AllIcons)
  }
}
</script>
