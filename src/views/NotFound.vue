<template>
  <v-row
    :dense="$vuetify.breakpoint.smAndDown"
    justify="center"
    align="center"
  >
    <v-col class="text-center">
      <div class="text-h5">
        {{ $t('app.general.title.not_found') }}
      </div>
      <app-btn
        to="/"
        class="mt-5"
      >
        {{ $t('app.general.btn.return_dashboard') }}
      </app-btn>
    </v-col>
  </v-row>
</template>

<script lang="ts">
import { Component, Vue } from 'vue-property-decorator'

@Component({})
export default class NotFound extends Vue {}
</script>
