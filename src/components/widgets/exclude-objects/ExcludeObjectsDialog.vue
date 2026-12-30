<template>
  <app-dialog
    v-model="open"
    :title="$t('app.gcode.label.exclude_object')"
    max-width="500"
    no-actions
  >
    <v-card-text>
      <v-btn-toggle
        v-if="layout"
        v-model="showMap"
        mandatory
        dense
        class="my-3"
        color="primary"
      >
        <v-btn :value="true">
          <v-icon
            left
            small
            >$parts</v-icon
          >
          {{ $t('app.gcode.label.object_map') }}
        </v-btn>
        <v-btn :value="false">
          <v-icon
            left
            small
            >$list</v-icon
          >
          {{ $t('app.gcode.label.object_list') }}
        </v-btn>
      </v-btn-toggle>
      <svg
        v-if="layout && showMap"
        class="object-map"
        :viewBox="layout.viewBox"
        :aria-label="$tc('app.gcode.label.object_map')"
      >
        <rect
          :x="bed.minX"
          :y="bed.minY"
          :width="bed.maxX - bed.minX"
          :height="bed.maxY - bed.minY"
          fill="none"
          stroke="currentColor"
          stroke-opacity="0.5"
        />
        <exclude-objects
          interactive
          :transform="layout.transform"
          @cancel="cancelObject"
        />
      </svg>
      <v-simple-table v-else>
        <tbody>
          <tr
            v-for="part in parts"
            :key="part.name"
          >
            <td
              :class="{
                'text--disabled': part.isExcluded,
                'info--text': part.isCurrent
              }"
              class="partName"
            >
              {{ part.name }}
            </td>
            <td class="actions">
              <app-btn
                icon
                :disabled="part.isExcluded"
                @click="cancelObject(part.name)"
              >
                <v-icon
                  dense
                  color="error"
                >
                  $cancelled
                </v-icon>
              </app-btn>
            </td>
          </tr>
        </tbody>
      </v-simple-table>
    </v-card-text>
  </app-dialog>
</template>

<script lang="ts">
import { Component, Mixins, VModel } from 'vue-property-decorator'
import StateMixin from '@/mixins/state'
import type { ExcludeObjectPart } from '@/store/printer/types'
import { encodeGcodeParamValue } from '@/util/gcode-helpers'
import ExcludeObjects from './ExcludeObjects.vue'
import { objectMapLayout } from './object-map'

@Component({ components: { ExcludeObjects } })
export default class ExcludeObjectsDialog extends Mixins(StateMixin) {
  @VModel({ type: Boolean })
  open?: boolean

  get parts(): ExcludeObjectPart[] {
    return this.$typedGetters['printer/getExcludeObjectParts']
  }

  showMap = true

  get bed() {
    return this.$typedGetters['printer/getBedSize']
  }

  get layout() {
    return objectMapLayout(
      this.parts,
      this.bed,
      this.$typedState.config.uiSettings.gcodePreview.flip
    )
  }

  async cancelObject(name: string) {
    const result = await this.$confirm(
      `${this.$tc('app.general.simple_form.msg.confirm_exclude_object')}\n${name}`
    )

    if (result && this.parts.some(part => part.name === name && !part.isExcluded)) {
      const reqId = name.toUpperCase().replace(/\s/g, '_')

      this.sendGcode(`EXCLUDE_OBJECT NAME=${encodeGcodeParamValue(reqId)}`)
    }
  }
}
</script>

<style lang="scss" scoped>
.object-map {
  display: block;
  width: 100%;
  max-height: 60vh;
  touch-action: manipulation;
}

.partName {
  word-break: break-all;
}

.actions {
  width: 32px;
}
</style>
