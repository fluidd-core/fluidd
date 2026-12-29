<template>
  <app-dialog
    v-model="open"
    :title="$t('app.general.label.api_key')"
    max-width="500"
  >
    <v-card-text>
      <app-text-field-with-copy
        :value="apiKey"
        filled
        dense
        single-line
        hide-details
        readonly
      />

      <v-layout
        align-center
        column
        class="pt-4"
      >
        <app-qr-code
          :value="apiKey"
          centered
        />
      </v-layout>
    </v-card-text>

    <template #actions>
      <v-spacer />

      <app-btn
        color="primary"
        text
        type="button"
        @click="handleRefreshApiKey"
      >
        {{ $t('app.general.btn.refresh') }}
      </app-btn>
    </template>
  </app-dialog>
</template>

<script lang="ts">
import { Component, Vue, VModel } from 'vue-property-decorator'

@Component({})
export default class ApiKeyDialog extends Vue {
  @VModel({ type: Boolean })
  open?: boolean

  get apiKey(): string {
    return this.$typedState.auth.apiKey
  }

  async handleRefreshApiKey() {
    const result = await this.$confirm(
      this.$tc('app.general.simple_form.msg.confirm_refresh_api_key')
    )

    if (result) {
      await this.$typedDispatch('auth/refreshApiKey')
    }
  }
}
</script>
