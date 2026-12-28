<template>
  <app-dialog
    v-model="open"
    :title="$t('app.general.label.add_user')"
    :save-button-text="$t('app.general.btn.add')"
    :save-button-loading="loading"
    max-width="500"
    @save="handleSave"
  >
    <v-card-text class="pa-0">
      <app-setting :title="$t('app.general.label.name')">
        <v-text-field
          v-model="username"
          autocomplete="username"
          filled
          dense
          spellcheck="false"
          class="mt-0"
          hide-details="auto"
          :rules="[$rules.required, $rules.lengthLessThanOrEqual(60)]"
        />
      </app-setting>

      <v-divider />

      <app-setting :title="$t('app.general.label.password')">
        <v-text-field
          v-model="password"
          autocomplete="new-password"
          filled
          dense
          type="password"
          class="mt-0"
          hide-details="auto"
          :rules="[
            $rules.required,
            $rules.lengthGreaterThanOrEqual(4),
            $rules.passwordNotEqualUsername(username)
          ]"
        />
      </app-setting>

      <v-divider />

      <app-setting :title="$t('app.general.label.repeat_password')">
        <v-text-field
          v-model="repeatPassword"
          autocomplete="new-password"
          filled
          dense
          type="password"
          class="mt-0"
          hide-details="auto"
          :rules="[$rules.required, $rules.passwordEqual(password)(repeatPassword)]"
        />
      </app-setting>
    </v-card-text>
  </app-dialog>
</template>

<script lang="ts">
import { Component, Vue, VModel } from 'vue-property-decorator'
import { SocketActions } from '@/api/socketActions'

@Component({})
export default class AddUserDialog extends Vue {
  @VModel({ type: Boolean })
  open?: boolean

  username: string = ''
  password: string = ''
  repeatPassword: string = ''
  loading = false

  async handleSave() {
    if (this.loading) return

    const isFirstUser = this.$typedState.auth.users.length === 0

    try {
      this.loading = true

      await SocketActions.accessPostUser(this.username, this.password)

      if (isFirstUser) {
        this.$typedDispatch('auth/checkTrust')
      }

      this.open = false
    } catch {
      // Swallow the rejection — the error already toasts via socket/onSocketError.
    } finally {
      this.loading = false
    }
  }
}
</script>
