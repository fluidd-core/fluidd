<template>
  <v-alert
    text
    dense
    icon="$warning"
    type="warning"
    class="ma-0"
  >
    <template v-if="printerWarnings.length > 0">
      <div class="mb-2">
        {{ $t('app.general.error.app_warnings_found', { appName }) }}
      </div>
      <ul class="mb-4">
        <li
          v-for="(warning, index) in printerWarnings"
          :key="index"
          v-safe-html="linkExternalUrls(warning)"
          class="text-pre-wrap"
        />
      </ul>
    </template>

    <template v-if="klipperWarnings.length > 0">
      <div class="mb-2">
        {{
          $t('app.general.error.app_warnings_found', {
            appName: $filters.prettyCase(klippyApp.name)
          })
        }}
      </div>
      <ul class="mb-4">
        <li
          v-for="(warning, index) in klipperWarnings"
          :key="index"
          v-safe-html="linkExternalUrls(warning.message)"
          class="text-pre-wrap"
        />
      </ul>
    </template>

    <template v-if="moonrakerFailedComponents.length > 0">
      <div class="mb-2">
        {{ $t('app.general.error.failed_components') }}
      </div>
      <ul class="mb-4">
        <li
          v-for="(failedComponent, index) in moonrakerFailedComponents"
          :key="index"
          v-safe-html="linkExternalUrls(failedComponent)"
          class="text-pre-wrap"
        />
      </ul>
    </template>

    <template v-if="moonrakerWarnings.length > 0">
      <div class="mb-2">
        {{ $t('app.general.error.app_warnings_found', { appName: 'Moonraker' }) }}
      </div>
      <ul class="mb-4">
        <li
          v-for="(warning, index) in moonrakerWarnings"
          :key="index"
          v-safe-html="linkExternalUrls(warning)"
          class="text-pre-wrap"
        />
      </ul>
    </template>

    <div v-if="printerWarnings.length > 0">
      <span v-safe-html="printerWarningsTxt" />
    </div>
    <div v-if="moonrakerFailedComponents.length > 0">
      <span v-safe-html="moonrakerFailedComponentsTxt" />
    </div>
  </v-alert>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import { Globals } from '@/globals'
import StateMixin from '@/mixins/state'
import type { KlippyApp } from '@/store/printer/types'
import { linkExternalUrls } from '@/util/html-helpers'

@Component({
  components: {}
})
export default class AppWarnings extends Mixins(StateMixin) {
  get docsUrl() {
    return Globals.DOCS_REQUIRED_CONFIGURATION
  }

  get moonrakerDocsUrl() {
    return Globals.DOCS_MOONRAKER_COMPONENTS
  }

  get printerWarningsTxt() {
    return this.$t('app.general.error.app_setup_link', {
      url: this.docsUrl
    })
  }

  get moonrakerFailedComponentsTxt() {
    return this.$t('app.general.error.components_config', {
      url: this.moonrakerDocsUrl
    })
  }

  get appName() {
    return Globals.APP_NAME
  }

  get klippyApp(): KlippyApp {
    return this.$typedGetters['printer/getKlippyApp']
  }

  get printerWarnings(): string[] {
    return this.$typedGetters['printer/getPrinterWarnings']
  }

  get klipperWarnings(): Klipper.ConfigFileWarningState[] {
    return this.$typedGetters['printer/getKlipperWarnings']
  }

  get moonrakerFailedComponents(): string[] {
    return this.$typedGetters['printer/getMoonrakerFailedComponents']
  }

  get moonrakerWarnings(): string[] {
    return this.$typedGetters['printer/getMoonrakerWarnings']
  }

  linkExternalUrls = linkExternalUrls
}
</script>
