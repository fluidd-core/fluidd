<template>
  <div class="file-system">
    <!-- <pre>selected: {{ selected }}</pre> -->
    <!-- <div class="bulk-actions" v-if="selected.length > 0">
      Some bulk actions.
    </div> -->

    <v-data-table
      v-model="selected"
      :headers="headers"
      :items="sortedFiles"
      :dense="dense"
      :page.sync="pageModel"
      :items-per-page.sync="itemsPerPage"
      :footer-props="{
        itemsPerPageOptions: [25, 50, 100, -1]
      }"
      :loading="loading"
      :custom-sort="keepOrder"
      :show-select="bulkActions"
      :no-data-text="$t('app.file_system.msg.not_found')"
      item-key="name"
      height="100%"
      mobile-breakpoint="0"
      must-sort
      :sort-by.sync="sortBy"
      :sort-desc.sync="sortDesc"
      class="rounded-0"
      fixed-header
    >
      <template #[`header.data-table-select`]>
        <v-simple-checkbox
          class="v-data-table__checkbox"
          :value="allSelected"
          :indeterminate="!allSelected && selected.length > 0"
          @input="handleSelectAll"
        />
      </template>

      <template #[`body.prepend`]="{ headers }">
        <app-data-table-row
          v-if="parentItem"
          :headers="headers"
          :item="{ name: parentItem.name }"
          @click.prevent="$emit('row-click', parentItem, $event)"
          @contextmenu.prevent="$emit('row-click', parentItem, $event)"
          @dragover="handleDragOver(parentItem, $event)"
          @dragenter.prevent
          @dragleave.prevent="handleDragLeave"
          @drop.prevent="handleDrop(parentItem, $event)"
        >
          <template #[`item.data-table-icons`]>
            <v-layout
              justify-center
              class="no-pointer-events"
            >
              <v-icon
                :small="dense"
                color="primary"
              >
                $folderUp
              </v-icon>
            </v-layout>
          </template>
        </app-data-table-row>
      </template>

      <template #item="{ headers, item, isSelected, select }">
        <app-data-table-row
          :key="item.name"
          :headers="headers"
          :item="item"
          :is-selected="isSelected"
          :select="select"
          :draggable="isItemDraggable(item)"
          :custom-getter="getItemValue"
          @click.prevent="$emit('row-click', item, $event)"
          @contextmenu.prevent="$emit('row-click', item, $event)"
          @dragstart="handleDragStart(item, $event)"
          @dragend="handleDragEnd"
          @dragover="handleDragOver(item, $event)"
          @dragenter.prevent
          @dragleave.prevent="handleDragLeave"
          @drop.prevent="handleDrop(item, $event)"
        >
          <template #[`item.data-table-icons`]>
            <v-layout
              justify-center
              class="no-pointer-events"
            >
              <v-icon
                v-if="!item.thumbnails?.length"
                :small="dense"
                :color="item.type === 'file' ? 'grey' : 'primary'"
              >
                {{ getItemIcon(item) }}
              </v-icon>
              <img
                v-else
                :style="{
                  'max-width': `${thumbnailSize}px`,
                  'max-height': `${thumbnailSize}px`
                }"
                :src="getThumbUrl(item, root, item.path, thumbnailSize > 16, item.modified)"
                loading="lazy"
              />
            </v-layout>
          </template>

          <template #[`item-value.parsing_errors`]="{ value }">
            <app-data-table-cell-metadata-errors :errors="value" />
          </template>

          <template #[`item-value.history.status`]>
            <job-history-item-status :job="item.history" />
          </template>

          <template #[`item-value.filament_colors`]="{ value }">
            <app-data-table-cell-colors :colors="value" />
          </template>

          <template #[`item-value.extruder_colors`]="{ value }">
            <app-data-table-cell-colors :colors="value" />
          </template>

          <template #[`item-value.filament_temps`]="{ value }">
            <app-data-table-cell-temps :temps="value" />
          </template>

          <template #[`item-value.first_layer_bed_temp`]="{ value }">
            {{ value }}<small>°C</small>
          </template>

          <template #[`item-value.first_layer_extr_temp`]="{ value }">
            {{ value }}<small>°C</small>
          </template>

          <template #[`item-value.chamber_temp`]="{ value }">
            {{ value }}<small>°C</small>
          </template>
        </app-data-table-row>
      </template>
    </v-data-table>
  </div>
</template>

<script lang="ts">
import { Component, Prop, Mixins, VModel, PropSync } from 'vue-property-decorator'
import FilesMixin from '@/mixins/files'
import type { AppDirectory, FileBrowserEntry, RootProperties } from '@/store/files/types'

import { get } from 'lodash-es'
import type { DataTableHeader } from 'vuetify'
import type { DefaultGetterFunction } from '@/components/ui/AppDataTableRow.vue'
import JobHistoryItemStatus from '@/components/widgets/history/JobHistoryItemStatus.vue'
import { SupportedImageFormats, SupportedMarkdownFormats, SupportedVideoFormats } from '@/globals'
import type { TextSortOrder } from '@/store/config/types'
import versionStringCompare from '@/util/version-string-compare'

@Component({
  components: {
    JobHistoryItemStatus
  }
})
export default class FileSystemBrowser extends Mixins(FilesMixin) {
  @VModel({ type: Array, required: true })
  selected!: FileBrowserEntry[]

  @Prop({ type: String, required: true })
  readonly root!: string

  @Prop({ type: Array, required: true })
  readonly files!: FileBrowserEntry[]

  @Prop({ type: String, required: true })
  readonly path!: string

  @Prop({ type: Boolean })
  readonly dense?: boolean

  @Prop({ type: Boolean })
  readonly loading?: boolean

  // Currently defined list of headers.
  @Prop({ type: Array, required: true })
  readonly headers!: DataTableHeader[]

  @PropSync('page', { type: Number, required: true })
  pageModel!: number

  @PropSync('dragState', { type: Boolean, required: true })
  dragStateModel!: boolean

  @Prop({ type: Boolean })
  readonly bulkActions?: boolean

  dragItem: FileBrowserEntry | null = null
  ghost?: HTMLDivElement = undefined

  // Only the name is displayed, the other values are placeholders.
  get parentItem(): AppDirectory | undefined {
    if (!this.path) return undefined

    return {
      type: 'directory',
      name: '..',
      dirname: '..',
      modified: 0,
      size: 0,
      permissions: 'rw'
    }
  }

  // Is the history component enabled
  get showHistory(): boolean {
    return this.$typedGetters['server/componentSupport']('history') && this.root === 'gcodes'
  }

  get rootProperties(): RootProperties {
    return this.$typedGetters['files/getRootProperties'](this.root)
  }

  get readonly() {
    return this.rootProperties.readonly
  }

  get thumbnailSize(): number {
    const thumbnailSize: number = this.$typedState.config.uiSettings.thumbnailSizes[this.root] ?? 32

    return this.dense ? thumbnailSize / 2 : thumbnailSize
  }

  get textSortOrder(): TextSortOrder {
    return this.$typedState.config.uiSettings.general.textSortOrder
  }

  get filesAndFoldersDragAndDrop(): boolean {
    return this.$typedState.config.uiSettings.general.filesAndFoldersDragAndDrop
  }

  get sortedFiles(): FileBrowserEntry[] {
    return this.customSort([...this.files], [this.sortBy], [this.sortDesc], this.$i18n.locale)
  }

  get allSelected(): boolean {
    return this.selected.length > 0 && this.selected.length === this.files.length
  }

  get draggedItems() {
    if (this.dragItem) {
      return this.selected.length > 0 ? this.selected : [this.dragItem]
    }

    return []
  }

  get sortBy(): string {
    const sortBy: string | null = this.$typedState.config.uiSettings.fileSystem.sortBy[this.root]

    return sortBy ?? 'modified'
  }

  set sortBy(value: string | null | undefined) {
    this.$typedDispatch('config/updateFileSystemSortBy', { root: this.root, value: value ?? null })
  }

  get sortDesc(): boolean {
    const sortDesc: boolean | null =
      this.$typedState.config.uiSettings.fileSystem.sortDesc[this.root]

    return sortDesc ?? true
  }

  set sortDesc(value: boolean | null | undefined) {
    this.$typedDispatch('config/updateFileSystemSortDesc', {
      root: this.root,
      value: value ?? null
    })
  }

  get itemsPerPage(): number {
    return this.$typedState.config.uiSettings.fileSystem.itemsPerPage
  }

  set itemsPerPage(value: number) {
    // The table also emits when the saved value loads, only save user changes
    if (value !== this.itemsPerPage) {
      this.$typedDispatch('config/updateFileSystemItemsPerPage', value)
    }
  }

  handleSelectAll(value: boolean) {
    if (!value) {
      this.selected = []

      return
    }

    const names = new Set(this.selected.map(item => item.name))

    this.selected = [...this.selected, ...this.sortedFiles.filter(item => !names.has(item.name))]
  }

  // `sortedFiles` is already sorted, so stop the table from sorting it again
  keepOrder(items: FileBrowserEntry[]) {
    return items
  }

  customSort(items: FileBrowserEntry[], sortBy: string[], sortDesc: boolean[], locale: string) {
    if (sortBy === null || !sortBy.length) return items

    const stringCollator = new Intl.Collator(locale, {
      sensitivity: 'accent',
      usage: 'sort'
    })

    return items.sort((a, b) => {
      if (a.type === 'directory' && b.type !== 'directory') return -1
      if (b.type === 'directory' && a.type !== 'directory') return 1

      for (let i = 0; i < sortBy.length; i++) {
        const sortKey = sortBy[i]

        const sortValues: unknown[] = [get(a, sortKey), get(b, sortKey)]

        // If values are equal, continue
        if (sortValues[0] === sortValues[1]) {
          continue
        }

        // If sorting descending, reverse values
        if (sortDesc[i]) {
          sortValues.reverse()
        }

        // If values are of type number, compare as number
        if (
          typeof sortValues[0] === 'number' &&
          typeof sortValues[1] === 'number' &&
          !Number.isNaN(sortValues[0]) &&
          !Number.isNaN(sortValues[1])
        ) {
          return sortValues[0] - sortValues[1]
        }

        const sortValuesAsString = sortValues.map(s => s?.toString() ?? '')

        if (this.textSortOrder === 'numeric-prefix') {
          const [sortA, sortB] = sortValuesAsString.map(s => s.match(/^\d+/))

          // If are number prefixed, compare prefixes as number
          if (sortA && sortB && sortA[0] !== sortB[0]) {
            return +sortA[0] - +sortB[0]
          }
        } else if (this.textSortOrder === 'version') {
          return versionStringCompare(sortValuesAsString[0], sortValuesAsString[1])
        }

        return stringCollator.compare(sortValuesAsString[0], sortValuesAsString[1])
      }

      return 0
    })
  }

  getItemIcon(item: FileBrowserEntry) {
    const readonly = !this.isItemWriteable(item)

    if (item.type === 'file') {
      if (item.extension === '.zip') {
        return readonly ? '$fileZipLock' : '$fileZip'
      } else if (
        SupportedImageFormats.includes(item.extension) ||
        SupportedVideoFormats.includes(item.extension)
      ) {
        return readonly ? '$fileImageLock' : '$fileImage'
      } else if (SupportedMarkdownFormats.includes(item.extension)) {
        return readonly ? '$fileDocumentLock' : '$fileDocument'
      } else {
        return readonly ? '$fileLock' : '$file'
      }
    } else {
      return readonly ? '$folderLock' : '$folder'
    }
  }

  // Determines if a row is currently in a draggable state or not.
  isItemDraggable(item: FileBrowserEntry) {
    return (
      this.filesAndFoldersDragAndDrop &&
      this.files.length > 0 &&
      (this.selected.length === 0 || this.selected.includes(item))
    )
  }

  isItemWriteable(item: FileBrowserEntry) {
    return !this.readonly && item.permissions.includes('w')
  }

  // Fake a drag image when the user drags a file or folder.
  handleDragStart(item: FileBrowserEntry, event: DragEvent) {
    this.handleDragEnd()
    this.dragItem = item
    this.dragStateModel = true

    if (event.dataTransfer) {
      const draggedItems = this.draggedItems

      this.ghost = document.createElement('div')
      this.ghost.classList.add('bulk-drag')
      this.ghost.classList.add(this.$vuetify.theme.dark ? 'theme--dark' : 'theme--light')
      this.ghost.textContent =
        draggedItems.length > 1
          ? this.$tc('app.file_system.tooltip.items_count', draggedItems.length)
          : item.name
      document.body.appendChild(this.ghost)
      event.dataTransfer.effectAllowed = 'all'
      event.dataTransfer.setDragImage(this.ghost, 0, 0)

      this.$emit('drag-start', item, draggedItems, event.dataTransfer)
    }
  }

  // File was dropped on another table row.
  handleDrop(item: FileBrowserEntry, event: DragEvent) {
    this.handleDragLeave(event)

    if (
      item.type === 'directory' &&
      this.isItemWriteable(item) &&
      event.dataTransfer &&
      this.dragItem &&
      this.dragItem !== item
    ) {
      const draggedItems = this.draggedItems

      if (!draggedItems.includes(item)) {
        this.$emit('move', draggedItems, item)
      }
    }

    this.handleDragEnd()
  }

  // Handles highlighting rows as drag over them
  handleDragOver(item: FileBrowserEntry, event: DragEvent) {
    if (
      item.type === 'directory' &&
      this.isItemWriteable(item) &&
      event.dataTransfer &&
      this.dragItem &&
      this.dragItem !== item &&
      !this.draggedItems.includes(item)
    ) {
      event.preventDefault()

      event.dataTransfer.dropEffect = 'move'

      if (event.target instanceof HTMLElement) {
        let element: HTMLElement | null = event.target

        while (element) {
          if (element.tagName === 'TR') {
            element.classList.add('active')

            return
          }

          element = element.parentElement
        }
      }
    }
  }

  // Handles un highlighting rows as we drag out of them.
  handleDragLeave(event: DragEvent) {
    if (event.target instanceof HTMLElement) {
      let element: HTMLElement | null = event.target

      while (element) {
        if (element.tagName === 'TR') {
          element.classList.remove('active')

          return
        }

        element = element.parentElement
      }
    }
  }

  // Drag ended
  handleDragEnd() {
    const ghost = this.ghost

    if (ghost) {
      ghost.remove()
      this.ghost = undefined
    }

    this.dragItem = null
    this.dragStateModel = false
  }

  beforeDestroy() {
    this.handleDragEnd()
  }

  getItemValue(
    item: FileBrowserEntry,
    header: DataTableHeader,
    defaultGetter: DefaultGetterFunction
  ) {
    const value = defaultGetter(item, header)

    if (typeof value === 'number') {
      switch (header.value) {
        case 'object_height':
        case 'filament_total':
        case 'history.filament_used':
          return this.$filters.getReadableLengthString(value)

        case 'first_layer_height':
        case 'layer_height':
        case 'nozzle_diameter':
          return `${value} mm`

        case 'filament_weight_total':
          return this.$filters.getReadableWeightString(value)

        case 'estimated_time':
        case 'history.print_duration':
        case 'history.total_duration':
          return this.$filters.formatCounterSeconds(value)

        case 'print_start_time':
        case 'modified':
          return this.$filters.formatDateTime(value * 1000)

        case 'size':
          return this.$filters.getReadableFileSizeString(value)
      }
    }

    if (Array.isArray(value) && value.length > 0) {
      switch (header.value) {
        case 'filament_weights':
          return value.map(x =>
            typeof x === 'number' ? this.$filters.getReadableWeightString(x) : x
          )

        case 'file_processors':
          return value.map(x => (typeof x === 'string' ? this.$filters.prettyCase(x) : x))
      }
    }

    return value
  }
}
</script>
