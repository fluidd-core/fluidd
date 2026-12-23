<template>
  <app-dialog
    v-model="open"
    :title="$t('app.afc.PrintStartDialog.Title')"
    width="600"
    :persistent="printStartPending"
    :disabled="printStartPending"
    @save="handlePrint"
  >
    <!-- Thumbnail preview -->
    <div
      v-if="thumbnailUrl"
      class="d-flex align-center justify-center thumbnail-container"
    >
      <v-img
        :src="thumbnailUrl"
        :max-width="thumbnailWidth"
        contain
        class="thumbnail-preview"
      />
    </div>

    <!-- Filename subtitle -->
    <v-card-title class="text-h5">
      {{ $t('app.afc.PrintStartDialog.StartJob') }}
    </v-card-title>
    <v-card-text class="pb-1 pt-3 px-4">
      <span class="text-body-2 text--secondary text-truncate d-block">
        {{ question }}
      </span>
    </v-card-text>

    <v-divider />

    <!-- Tool rows -->
    <v-card-text class="pa-0">
      <afc-print-start-dialog-tool
        v-for="(toolIndex, index) in usedTools"
        :key="toolIndex"
        :file="currentFile"
        :tool-index="toolIndex"
        :disabled="printStartPending"
        :class="{ 'border-top': index > 0 }"
      />
    </v-card-text>

    <app-print-start-options v-model="printStartOptions" />

    <template #actions>
      <app-btn
        text
        color="primary"
        type="button"
        :disabled="printStartPending || !currentFile || !usedTools.length"
        @click="handleAutoMap"
      >
        {{ $t('app.afc.PrintStartDialog.AutoMap') }}
      </app-btn>

      <v-spacer />

      <app-btn
        text
        color="warning"
        type="button"
        :disabled="printStartPending"
        @click="open = false"
      >
        {{ $t('app.general.btn.cancel') }}
      </app-btn>
      <app-btn
        color="primary"
        type="submit"
        :loading="printStartPending"
        :disabled="printStartPending"
      >
        {{ $t('app.general.btn.print') }}
      </app-btn>
    </template>
  </app-dialog>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import { SocketActions } from '@/api/socketActions'
import { EventBus } from '@/eventBus'
import AfcMixin from '@/mixins/afc'
import FilesMixin from '@/mixins/files'
import PrintStartMixin from '@/mixins/print-start'
import StateMixin from '@/mixins/state'
import type { AppFileWithMeta } from '@/store/files/types'
import { autoMap, type AutoMapLane, type AutoMapTool } from '@/util/afc-auto-map'
import { encodeGcodeParamValue } from '@/util/gcode-helpers'
import getFilePaths from '@/util/get-file-paths'
import { isMoonrakerNotFoundError } from '@/util/is-socket-error'

@Component({
  components: {
    AfcPrintStartDialogTool: () => import('./AfcPrintStartDialogTool.vue')
  }
})
export default class AfcPrintStartDialog extends Mixins(
  StateMixin,
  AfcMixin,
  FilesMixin,
  PrintStartMixin
) {
  get open(): boolean {
    return this.$typedState.afc.dialog.show
  }

  set open(val: boolean) {
    this.$typedCommit('afc/setDialogState', {
      ...this.$typedState.afc.dialog,
      show: val
    })
  }

  get filename(): string | undefined {
    return this.$typedState.afc.dialog.filename
  }

  get currentFile(): AppFileWithMeta | undefined {
    if (!this.filename) return undefined

    const { filename, rootPath } = getFilePaths(this.filename, 'gcodes')
    return this.$typedGetters['files/getFile'](rootPath, filename)
  }

  get shortFilename(): string {
    if (!this.filename) return ''
    return getFilePaths(this.filename, 'gcodes').filename
  }

  get activeSpool() {
    return this.$typedGetters['spoolman/getActiveSpool']
  }

  get question(): string {
    if (this.activeSpool) {
      return this.$t('app.afc.PrintStartDialog.QuestionWithSpool', {
        filename: this.shortFilename
      }).toString()
    }

    return this.$t('app.afc.PrintStartDialog.Question', {
      filename: this.shortFilename
    }).toString()
  }

  get thumbnailUrl(): string {
    if (!this.currentFile || !this.filename) return ''

    const { path } = getFilePaths(this.filename, 'gcodes')
    return this.getThumbUrl(this.currentFile, 'gcodes', path, true, this.currentFile.modified)
  }

  get thumbnailWidth(): number {
    const thumb = this.currentFile?.thumbnails?.reduce((a, b) => (a.size > b.size ? a : b))
    return thumb?.width ?? 400
  }

  get usedTools(): number[] {
    const filamentWeights: number[] = this.currentFile?.filament_weights ?? []

    return filamentWeights.reduce<number[]>((tools, weight, index) => {
      if (weight > 0) tools.push(index)
      return tools
    }, [])
  }

  // Map used tools to loaded lanes with the lowest total cost (see util/afc-auto-map)
  handleAutoMap() {
    if (this.printStartPending) return

    const file = this.currentFile
    if (!file || !this.usedTools.length) return

    const isMapped = (lane: string, tool: number) => {
      const map = this.getAfcLaneObject(lane)?.map
      return (Array.isArray(map) ? map : [map]).some(t => t?.toLowerCase() === `t${tool}`)
    }

    const tools: AutoMapTool[] = this.usedTools.map(tool => ({
      tool,
      color: file.filament_colors?.[tool],
      material: file.filament_type?.[tool],
      weight: file.filament_weights?.[tool]
    }))

    const lanes: AutoMapLane[] = this.afcLanes
      .map(lane => ({ lane, info: this.getAfcLaneInfo(lane) }))
      .filter(({ info }) => info.filamentLoaded)
      .map(({ lane, info }) => ({
        lane,
        color: info.color,
        material: info.material,
        weight: info.remainingWeight,
        current: this.usedTools.reduce<boolean[]>((acc, tool) => {
          acc[tool] = isMapped(lane, tool)
          return acc
        }, [])
      }))

    if (!lanes.length) {
      EventBus.$emit(this.$t('app.afc.PrintStartDialog.AutoMapNoLanes').toString(), {
        type: 'warning'
      })
      return
    }

    const mapping = autoMap(tools, lanes)
    const unmapped = tools.filter(({ tool }) => !mapping.has(tool)).map(({ tool }) => `T${tool}`)

    const gcode = [...mapping]
      .filter(([tool, lane]) => !isMapped(lane, tool))
      .map(
        ([tool, lane]) =>
          `SET_MAP LANE=${encodeGcodeParamValue(lane)} MAP=${encodeGcodeParamValue(`T${tool}`)}`
      )

    if (gcode.length) {
      this.sendGcode(gcode.join('\n'))
    }

    if (unmapped.length) {
      EventBus.$emit(
        this.$t('app.afc.PrintStartDialog.AutoMapUnmapped', {
          tools: unmapped.join(', ')
        }).toString(),
        { type: 'warning' }
      )
    } else if (!gcode.length) {
      EventBus.$emit(this.$t('app.afc.PrintStartDialog.AutoMapUnchanged').toString(), {
        type: 'success'
      })
    }
  }

  async handlePrint() {
    if (this.filename) {
      if (!(await this.startPrint(this.filename))) return

      if (this.$route.name !== 'home') {
        this.$router.push({ name: 'home' })
      }
    }
    this.open = false
  }

  @Watch('open')
  onOpenChange(val: boolean) {
    if (val) this.loadPrintStartOptions()
    else this.printStartOptions = []

    if (val && this.filename && this.currentFile == null) {
      SocketActions.serverFilesMetadata(this.filename, { suppressError: isMoonrakerNotFoundError })
    }
  }
}
</script>

<style scoped>
.thumbnail-container {
  background-color: rgba(0, 0, 0, 0.6);
  max-height: 250px;
  overflow: hidden;
}

.thumbnail-preview {
  max-height: 250px;
}

.border-top {
  border-top: thin solid rgba(255, 255, 255, 0.12);
}

.v-application.theme--light .border-top {
  border-top: thin solid rgba(0, 0, 0, 0.12);
}
</style>
