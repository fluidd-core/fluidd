<template>
  <div class="app-data-table-cell-metadata-errors">
    <v-tooltip top>
      <template #activator="{ on, attrs }">
        <v-icon
          v-bind="attrs"
          small
          color="warning"
          v-on="on"
        >
          $warning
        </v-icon>
      </template>
      <div
        v-for="error in errors"
        :key="`metadata-error:${error.field}`"
      >
        <span class="text-pre-wrap">{{ error.field }}: {{ error.message }}</span>
      </div>
    </v-tooltip>
  </div>
</template>

<script lang="ts">
import { Component, Prop, Vue } from 'vue-property-decorator'

@Component({})
export default class AppDataTableCellMetadataErrors extends Vue {
  @Prop({ type: Array, required: true })
  readonly errors!: Moonraker.Files.MetadataParsingError[]
}
</script>
