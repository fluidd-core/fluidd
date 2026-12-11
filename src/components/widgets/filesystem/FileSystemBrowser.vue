<template>
  <div class="file-system">
    <!-- <pre>selected: {{ selected }}</pre> -->
    <!-- <div class="bulk-actions" v-if="selected.length > 0">
      Some bulk actions.
    </div> -->

    <v-data-table
      v-model="selected"
      :headers="headers"
      :items="files"
      :dense="dense"
      disable-pagination
      :loading="loading"
      :custom-sort="customSort"
      :search="search"
      :show-select="bulkActions"
      :no-data-text="$t('app.file_system.msg.not_found')"
      :no-results-text="$t('app.file_system.msg.not_found')"
      item-key="name"
      height="100%"
      mobile-breakpoint="0"
      must-sort
      :sort-by.sync="sortBy"
      :sort-desc.sync="sortDesc"
      hide-default-footer
      class="rounded-0"
      fixed-header
    >
      <template #body="{ items, headers: tableHeaders, isSelected, select }">
        <tbody>
          <app-data-table-row
            v-if="parentItem"
            :headers="tableHeaders"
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

          <tr
            v-if="items.length === 0"
            class="v-data-table__empty-wrapper"
          >
            <td :colspan="tableHeaders.length">
              {{
                loading
                  ? $vuetify.lang.t('$vuetify.dataIterator.loadingText')
                  : $t('app.file_system.msg.not_found')
              }}
            </td>
          </tr>

          <template v-else>
            <tr
              v-if="getVirtualRange(items.length).topSpacerHeight > 0"
              class="virtual-spacer-row"
              aria-hidden="true"
            >
              <td
                :colspan="tableHeaders.length"
                :style="{ height: `${getVirtualRange(items.length).topSpacerHeight}px` }"
              />
            </tr>

            <app-data-table-row
              v-for="item in items.slice(
                getVirtualRange(items.length).startIndex,
                getVirtualRange(items.length).endIndex
              )"
              :key="item.name"
              :headers="tableHeaders"
              :item="item"
              :is-selected="isSelected(item)"
              :select="createRowSelectHandler(select, item)"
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

            <tr
              v-if="getVirtualRange(items.length).bottomSpacerHeight > 0"
              class="virtual-spacer-row"
              aria-hidden="true"
            >
              <td
                :colspan="tableHeaders.length"
                :style="{ height: `${getVirtualRange(items.length).bottomSpacerHeight}px` }"
              />
            </tr>
          </template>
        </tbody>
      </template>
    </v-data-table>
  </div>
</template>

<script lang="ts">
import { Component, Prop, Mixins, VModel, PropSync, Watch } from 'vue-property-decorator'
import FilesMixin from '@/mixins/files'
import type { AppDirectory, FileBrowserEntry, RootProperties } from '@/store/files/types'

import type { DataTableHeader } from 'vuetify'
import type { DefaultGetterFunction } from '@/components/ui/AppDataTableRow.vue'
import JobHistoryItemStatus from '@/components/widgets/history/JobHistoryItemStatus.vue'
import { SupportedImageFormats, SupportedMarkdownFormats, SupportedVideoFormats } from '@/globals'
import type { TextSortOrder } from '@/store/config/types'
import { sortFileBrowserEntries } from '@/util/file-system-sort'
import { computeVirtualRange } from '@/util/virtual-scroll'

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

  @Prop({ type: String })
  readonly search?: string

  @PropSync('dragState', { type: Boolean, required: true })
  dragStateModel!: boolean

  @Prop({ type: Boolean })
  readonly bulkActions?: boolean

  dragItem: FileBrowserEntry | null = null
  ghost?: HTMLDivElement = undefined

  scrollTop = 0
  viewportHeight = 600
  scrollWrapper: HTMLElement | null = null
  resizeObserver: ResizeObserver | null = null
  scrollRafId: number | null = null

  get selectedSet(): Set<FileBrowserEntry> {
    return new Set(this.selected)
  }

  get estimatedRowHeight(): number {
    return this.dense ? Math.max(32, this.thumbnailSize + 8) : Math.max(48, this.thumbnailSize + 16)
  }

  mounted() {
    this.$nextTick(() => {
      const wrapper = this.$el.querySelector('.v-data-table__wrapper')

      if (wrapper instanceof HTMLElement) {
        this.scrollWrapper = wrapper

        if (wrapper.clientHeight > 0) {
          this.viewportHeight = wrapper.clientHeight
        }

        wrapper.addEventListener('scroll', this.handleScroll, { passive: true })

        if (typeof ResizeObserver !== 'undefined') {
          this.resizeObserver = new ResizeObserver(() => {
            if (wrapper.clientHeight > 0) {
              this.viewportHeight = wrapper.clientHeight
            }
          })

          this.resizeObserver.observe(wrapper)
        }
      }
    })
  }

  beforeDestroy() {
    if (this.scrollWrapper) {
      this.scrollWrapper.removeEventListener('scroll', this.handleScroll)
      this.scrollWrapper = null
    }

    if (this.scrollRafId !== null) {
      cancelAnimationFrame(this.scrollRafId)
      this.scrollRafId = null
    }

    if (this.resizeObserver) {
      this.resizeObserver.disconnect()
      this.resizeObserver = null
    }
  }

  handleScroll() {
    if (this.scrollRafId !== null) {
      return
    }

    this.scrollRafId = requestAnimationFrame(() => {
      this.scrollRafId = null

      if (this.scrollWrapper) {
        this.scrollTop = this.scrollWrapper.scrollTop
      }
    })
  }

  resetScroll() {
    if (this.scrollWrapper) {
      this.scrollWrapper.scrollTop = 0
    }

    this.scrollTop = 0
  }

  @Watch('path')
  @Watch('root')
  @Watch('search')
  @Watch('sortBy')
  @Watch('sortDesc')
  onViewportQueryChange() {
    this.resetScroll()
  }

  getVirtualRange(totalItems: number) {
    return computeVirtualRange(
      totalItems,
      this.scrollTop,
      this.viewportHeight,
      this.estimatedRowHeight
    )
  }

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

  createRowSelectHandler(
    select: (item: FileBrowserEntry, value: boolean) => void,
    item: FileBrowserEntry
  ) {
    return (value: boolean) => select(item, value)
  }

  customSort(items: FileBrowserEntry[], sortBy: string[], sortDesc: boolean[], locale: string) {
    return sortFileBrowserEntries(items, sortBy, sortDesc, locale, this.textSortOrder)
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
      (this.selected.length === 0 || this.selectedSet.has(item))
    )
  }

  isItemWriteable(item: FileBrowserEntry) {
    return !this.readonly && item.permissions.includes('w')
  }

  // Fake a drag image when the user drags a file or folder.
  handleDragStart(item: FileBrowserEntry, event: DragEvent) {
    if (this.dragStateModel !== true) {
      this.dragItem = item
      this.dragStateModel = true
    }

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
      document.body.removeChild(ghost)
      this.ghost = undefined
    }

    this.dragItem = null
    this.dragStateModel = false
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
<style lang="scss" scoped>
.virtual-spacer-row,
.virtual-spacer-row:hover {
  background: transparent !important;
  pointer-events: none;
}

.virtual-spacer-row > td {
  padding: 0 !important;
  border: none !important;
}
</style>
