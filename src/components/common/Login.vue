<template>
  <v-container
    fluid
    class="fill-height"
  >
    <v-row
      :dense="$vuetify.breakpoint.smAndDown"
      justify="center"
      align="center"
    >
      <v-col
        cols="12"
        md="4"
        lg="3"
        xl="2"
      >
        <v-form
          ref="form"
          @submit.prevent="handleLogin"
        >
          <div class="text-center">
            <p>
              <span class="text-pre-wrap">{{ $t('app.general.msg.welcome_back') }}</span>
            </p>

            <v-alert
              v-if="error"
              type="error"
            >
              <span class="text-pre-wrap">{{ error }}</span>
            </v-alert>

            <v-text-field
              v-model="username"
              :label="$t('app.general.label.username')"
              autocomplete="username"
              spellcheck="false"
              filled
              dense
              hide-details="auto"
              :rules="[$rules.required]"
              :disabled="loading"
              class="mb-4"
            />

            <v-text-field
              v-model="password"
              :label="$t('app.general.label.password')"
              autocomplete="current-password"
              filled
              dense
              type="password"
              hide-details="auto"
              :rules="[$rules.required]"
              :disabled="loading"
              class="mb-4"
            />

            <v-select
              v-if="availableSources.length > 1"
              v-model="source"
              :label="$t('app.general.label.auth_source')"
              filled
              dense
              hide-details="auto"
              :disabled="loading"
              :items="
                availableSources.map(value => ({ text: $t(`app.general.label.${value}`), value }))
              "
              class="mb-4"
            />

            <app-btn
              type="submit"
              :disabled="loading"
              :loading="loading"
              large
              block
              class="mb-6"
            >
              {{ $t('app.general.btn.login') }}
            </app-btn>

            <app-btn
              plain
              class="custom-transform-class text-none"
              :href="$globals.DOCS_AUTH_LOST_PASSWORD"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ $t('app.general.btn.forgot_password') }}
            </app-btn>

            <app-btn
              plain
              class="custom-transform-class text-none"
              :href="$globals.DOCS_AUTH"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ $t('app.general.btn.auth_unsure') }}
            </app-btn>
          </div>
        </v-form>
      </v-col>
    </v-row>
  </v-container>
</template>

<script lang="ts">
import { consola } from 'consola'
import { Component, Mixins, Ref } from 'vue-property-decorator'
import type { VForm } from 'vuetify/lib'
import { SocketActions } from '@/api/socketActions'
import StateMixin from '@/mixins/state'
import { isMoonrakerError } from '@/util/is-moonraker-error'

@Component({})
export default class Login extends Mixins(StateMixin) {
  @Ref('form')
  readonly form!: VForm

  username = ''
  password = ''
  error = ''
  loading = false
  source = 'moonraker'
  availableSources = [this.source]

  async mounted() {
    try {
      this.$typedCommit('config/setLayoutMode', false)

      const authInfo = await SocketActions.accessInfo()

      if (authInfo.available_sources != null) {
        this.availableSources = authInfo.available_sources
      }
      if (authInfo.default_source != null) {
        this.source = authInfo.default_source
      }
    } catch (e) {
      consola.debug('accessInfo on Login mount failed', e)
    }
  }

  async handleLogin() {
    if (!this.form.validate()) return

    this.error = ''
    this.loading = true
    try {
      await this.$typedDispatch('auth/login', {
        username: this.username,
        password: this.password,
        source: this.source
      })
    } catch (e) {
      const message = isMoonrakerError(e) || e instanceof Error ? e.message : ''

      // Moonraker rejects LDAP logins with just "Unauthorized"
      this.error =
        message && message !== 'Unauthorized'
          ? message
          : this.$tc('app.general.simple_form.error.credentials')
    }
    this.loading = false
  }
}
</script>
