<template>
  <app-dialog
    v-model="open"
    :title="filename"
    :width="calculatedWidth"
    no-actions
  >
    <v-card-text
      v-if="open"
      class="py-4"
    >
      <v-layout
        v-if="!isMarkdown"
        justify-center
      >
        <video
          v-if="isVideo"
          controls
          disablePictureInPicture
          playsinline
        >
          <source
            :src="src"
            :type="type"
          />
        </video>

        <img
          v-else-if="isImage"
          :src="src"
        />

        <div v-else>
          {{
            $t('app.general.simple_form.msg.no_file_preview', {
              name: extension ? `${extension} files` : filename
            })
          }}
        </div>
      </v-layout>

      <div
        v-else-if="renderedMarkdown"
        v-safe-html="renderedMarkdown"
        class="markdown-container"
      />
    </v-card-text>

    <template v-if="file">
      <v-divider />

      <v-card-actions class="pt-4">
        <app-btn
          v-if="firmwareDocsUrl"
          :href="firmwareDocsUrl"
          target="_blank"
          rel="noopener noreferrer"
          color="primary"
          text
        >
          {{ $t('app.general.btn.open_online_docs') }}
        </app-btn>

        <v-spacer />
        <app-btn
          v-if="!readonly"
          text
          color="error"
          @click="$emit('remove', file)"
        >
          <v-icon>$delete</v-icon>
          {{ $t('app.general.btn.remove') }}
        </app-btn>
        <app-btn
          color="primary"
          @click="$emit('download', file)"
        >
          <v-icon>$download</v-icon>
          {{ $t('app.general.btn.download') }}
        </app-btn>
      </v-card-actions>
    </template>
  </app-dialog>
</template>

<script lang="ts">
import { consola } from 'consola'
import { Marked } from 'marked'
import { baseUrl } from 'marked-base-url'
import { Component, Prop, Mixins, VModel, Watch } from 'vue-property-decorator'
import StateMixin from '@/mixins/state'
import type { AppFile } from '@/store/files/types'
import type { KlippyApp } from '@/store/printer/types'

@Component({})
export default class FilePreviewDialog extends Mixins(StateMixin) {
  @VModel({ type: Boolean })
  open?: boolean

  @Prop({ type: String })
  readonly root?: string

  @Prop({ type: String })
  readonly path?: string

  @Prop({ type: Object })
  readonly file?: AppFile

  @Prop({ type: String, required: true })
  readonly filename!: string

  @Prop({ type: String })
  readonly extension?: string

  @Prop({ type: String, required: true })
  readonly src!: string

  @Prop({ type: String, required: true })
  readonly type!: string

  @Prop({ type: Number })
  readonly width?: number

  @Prop({ type: Boolean })
  readonly readonly?: boolean

  renderedMarkdown: string | null = null

  abortController: AbortController | null = null

  get calculatedWidth() {
    const { width: viewportWidth, mdAndDown } = this.$vuetify.breakpoint
    const defaultWidth = viewportWidth * (mdAndDown ? 1 : 0.75)
    return Math.min(viewportWidth * 0.9, Math.max(this.width ?? defaultWidth, defaultWidth / 2))
  }

  get isVideo() {
    return this.type.startsWith('video/')
  }

  get isImage() {
    return this.type.startsWith('image/')
  }

  get isMarkdown() {
    return this.type.startsWith('text/markdown')
  }

  get klippyApp(): KlippyApp {
    return this.$typedGetters['printer/getKlippyApp']
  }

  get firmwareDocsUrl(): string | undefined {
    if (!this.file || this.root !== 'docs' || !this.isMarkdown) {
      return undefined
    }

    const page = `${this.file.filename.slice(0, -this.file.extension.length)}.html`

    const segments = [...this.file.path.split('/').filter(Boolean), page]

    return `${this.klippyApp.domain}/${segments.map(encodeURIComponent).join('/')}`
  }

  get apiUrl(): string {
    return this.$typedState.config.apiUrl
  }

  async LoadMarkdown(signal: AbortSignal) {
    if (!this.path) {
      // refuse rendering markdown if no base path has been supplied
      consola.error('[FilePreviewDialog] missing path property in markdown viewer')

      return
    }

    try {
      const response = await fetch(this.src, { signal })
      const data = await response.text()

      const apiFileUrl = `${this.apiUrl}/server/files/${this.path}/`

      const baseUrlExtension = baseUrl(apiFileUrl)

      const marked = new Marked(baseUrlExtension)

      const renderedMarkdown = await marked.parse(data, {
        async: true
      })

      if (!signal.aborted) {
        this.renderedMarkdown = renderedMarkdown
      }
    } catch (error: unknown) {
      if (!signal.aborted) {
        consola.error('[FilePreviewDialog] load markdown', error)
      }
    }
  }

  @Watch('open')
  onOpenChanged(value: boolean) {
    if (value && this.isMarkdown) {
      const controller = (this.abortController = new AbortController())

      this.LoadMarkdown(controller.signal)
    } else {
      this.abortController?.abort()
      this.abortController = null

      this.renderedMarkdown = null
    }
  }

  beforeDestroy() {
    this.abortController?.abort()
  }
}
</script>

<style lang="scss" scoped>
video,
img {
  max-width: 100%;
  max-height: calc(90vh - 144px);
}

:deep(.markdown-container) {
  img {
    max-width: 100% !important;
  }

  table {
    border-collapse: collapse;

    th,
    td {
      border: 1px solid;
      padding: 2px 6px;
    }
  }

  pre > code {
    display: block;
  }

  * {
    margin-bottom: 1em;
  }
}
</style>
