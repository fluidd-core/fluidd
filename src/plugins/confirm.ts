import type _Vue from 'vue'
import AppConfirmDialog, {
  type ConfirmButton,
  type ConfirmType
} from '@/components/common/AppConfirmDialog.vue'

export interface ConfirmOptions {
  message: string
  title?: string
  type?: ConfirmType
  signal?: AbortSignal
}

/**
 * Both forms resolve to `undefined` when the dialog is dismissed.
 */
export interface ConfirmFunction {
  <T extends string>(
    options: ConfirmOptions & { buttons: ConfirmButton<T>[] }
  ): Promise<T | undefined>
  (messageOrOptions: string | ConfirmOptions): Promise<boolean | undefined>
}

/** Long enough for the v-dialog close transition to finish. */
const DESTROY_DELAY = 500

export const ConfirmPlugin = {
  install(Vue: typeof _Vue) {
    Vue.prototype.$confirm = function (
      this: _Vue,
      messageOrOptions: string | (ConfirmOptions & { buttons?: ConfirmButton[] })
    ) {
      const options =
        typeof messageOrOptions === 'string' ? { message: messageOrOptions } : messageOrOptions
      const { signal, ...propsData }: ConfirmOptions & { buttons?: ConfirmButton[] } = options

      if (signal?.aborted) {
        return Promise.resolve(undefined)
      }

      return new Promise<string | boolean | undefined>(resolve => {
        // The root provides i18n and vuetify
        const dialog = new AppConfirmDialog({
          parent: this.$root,
          propsData
        })

        const handleAbort = () => dialog.close()

        signal?.addEventListener('abort', handleAbort)

        dialog.$once('close', (value?: string | boolean) => {
          signal?.removeEventListener('abort', handleAbort)

          resolve(value)

          setTimeout(() => dialog.$destroy(), DESTROY_DELAY)
        })

        // v-dialog attaches its own content to the app element
        dialog.$mount()
      })
    }
  }
}

declare module 'vue/types/vue' {
  interface Vue {
    $confirm: ConfirmFunction
  }
}
