<template>
  <app-dialog
    v-model="open"
    max-width="320"
    :save-button-disabled="status !== 'verified'"
    :valid.sync="valid"
    :title="$t('app.general.title.add_printer')"
    :help-tooltip="$t('app.endpoint.tooltip.endpoint_examples')"
    @save="addInstance"
  >
    <v-card-text>
      <span v-safe-html="helpTxt" />

      <v-text-field
        v-model="url"
        type="url"
        spellcheck="false"
        autofocus
        :label="$t('app.general.label.api_url')"
        persistent-hint
        :hint="$t('app.endpoint.hint.add_printer')"
        :loading="status === 'verifying'"
        :rules="[$rules.required, customRules.url]"
      >
        <template #append-outer>
          <v-icon
            v-if="status === 'verifying'"
            class="spin"
            color="primary"
          >
            $loading
          </v-icon>
          <v-icon
            v-if="status === 'unverified'"
            color="error"
          >
            $cloudAlert
          </v-icon>
          <v-icon
            v-if="status === 'verified'"
            color="success"
          >
            $cloudCheck
          </v-icon>
        </template>
      </v-text-field>

      <v-alert
        v-if="error"
        v-safe-html="error"
        dense
        text
        type="error"
        class="mt-3 mb-2"
      />

      <p
        v-if="note"
        v-safe-html="note"
        class="mb-0"
      />
    </v-card-text>
  </app-dialog>
</template>

<script lang="ts">
import { Debounce } from 'vue-debounce-decorator'
import { Component, Mixins, VModel, Watch } from 'vue-property-decorator'
import { Globals } from '@/globals'
import StateMixin from '@/mixins/state'
import diagnoseHttpEndpoint from '@/util/http-endpoint-diagnostics'
import webSocketWrapper from '@/util/web-socket-wrapper'

@Component({})
export default class AddInstanceDialog extends Mixins(StateMixin) {
  @VModel({ type: Boolean })
  open?: boolean

  valid = true
  status: 'unverified' | 'verifying' | 'verified' = 'unverified'
  error: string | null = null
  note: string | null = null

  get customRules() {
    return {
      url: (v: string) => this.validUrl(v) || this.$t('app.general.simple_form.error.invalid_url')
    }
  }

  /**
   * Validates a URL
   */
  validUrl(url: string) {
    try {
      this.$filters.getApiUrls(url)
    } catch {
      return false
    }
    return true
  }

  timer = 0
  url = ''

  abortController?: AbortController = undefined

  // Watch for valid url changes.
  @Watch('url')
  onUrlChange(value: string, oldVal: string) {
    if (value === oldVal) return

    // The previous result belongs to the previous url: drop it, and cancel its
    // probe, so Save stays disabled until the new url is verified.
    this.abortController?.abort()
    this.status = 'unverified'
    this.error = null
    this.note = null

    // `valid` lags behind `url` here, so the debounced handler checks it instead.
    this.handleUrlChange(value)
  }

  @Debounce(750)
  async handleUrlChange(value: string) {
    if (this.valid) {
      this.status = 'verifying'

      const { apiUrl, socketUrl } = this.$filters.getApiUrls(value)

      // Cancel any in-flight probe before starting a new one.
      this.abortController?.abort()

      this.abortController = new AbortController()
      const { signal } = this.abortController

      const result = await webSocketWrapper(socketUrl, {
        timeout: 3000,
        signal
      })

      // Superseded by a newer url while awaiting; it owns the UI state now.
      if (signal.aborted) return

      if (result.ok) {
        this.status = 'verified'
        return
      }

      let verified = false

      if (result.reason === 'error') {
        verified = await this.diagnoseError(apiUrl, result.message, signal)
      } else if (result.reason === 'timeout') {
        this.note = this.$t('app.endpoint.error.cant_connect').toString()
      }

      if (!signal.aborted) {
        this.status = verified ? 'verified' : 'unverified'
      }
    }
  }

  async diagnoseError(apiUrl: string, wsMessage: string, signal: AbortSignal): Promise<boolean> {
    const diagnostic = await diagnoseHttpEndpoint(apiUrl, {
      timeout: 3000,
      signal
    })

    if (signal.aborted) return false

    switch (diagnostic.kind) {
      case 'mixed-content':
        this.error = this.$t('app.endpoint.error.mixed_content').toString()
        break

      case 'cors':
        this.error = this.$t('app.endpoint.error.cors_error').toString()
        this.note = this.$t('app.endpoint.error.cors_note', {
          url: Globals.DOCS_MULTIPLE_INSTANCES
        }).toString()
        break

      case 'reachable':
        if (diagnostic.status === 401 || diagnostic.status === 403) {
          this.note = this.$t('app.endpoint.msg.auth_required').toString()
          return true
        } else {
          this.error = this.$t('app.endpoint.error.websocket_failed').toString()
        }
        break

      case 'unreachable':
        this.error = wsMessage
        this.note = this.$t('app.endpoint.error.cant_connect').toString()
        break

      case 'cancelled':
        // Superseded by a newer probe; leave the UI state untouched.
        break
    }

    return false
  }

  get helpTxt() {
    return this.$t('app.endpoint.msg.trouble', {
      url: Globals.DOCS_MULTIPLE_INSTANCES
    })
  }

  addInstance() {
    const apiConfig = this.$filters.getApiUrls(this.url)
    this.open = false
    this.$emit('resolve', apiConfig)
  }

  beforeDestroy() {
    this.abortController?.abort()
  }
}
</script>
