import type _Vue from 'vue'
import AppConfirmDialog, {
  type ConfirmButton,
  type ConfirmType
} from '@/components/common/AppConfirmDialog.vue'

export interface ConfirmOptions<T extends string | boolean = boolean> {
  message: string
  title?: string
  type?: ConfirmType
  buttons?: ConfirmButton<T>[]
  signal?: AbortSignal
}

/**
 * Resolves to `undefined` when the dialog is dismissed.
 */
export type ConfirmFunction = <T extends string | boolean = boolean>(
  messageOrOptions: string | ConfirmOptions<T>
) => Promise<T | undefined>

/** Long enough for the v-dialog close transition to finish. */
const DESTROY_DELAY = 500

export const ConfirmPlugin = {
  install(Vue: typeof _Vue) {
    Vue.prototype.$confirm = function (
      this: _Vue,
      messageOrOptions: string | ConfirmOptions<string | boolean>
    ) {
      const { signal, ...propsData } =
        typeof messageOrOptions === 'string' ? { message: messageOrOptions } : messageOrOptions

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
