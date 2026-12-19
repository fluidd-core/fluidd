import Vue from 'vue'
import { Component } from 'vue-property-decorator'
import { SocketActions } from '@/api/socketActions'
import AppPrintStartDialog from '@/components/common/AppPrintStartDialog.vue'
import { EventBus } from '@/eventBus'
import {
  getPrintStartOptions,
  getPrintStartOptionsGcode,
  PRINT_START_OPTIONS_MACRO,
  type PrintStartOption
} from '@/util/print-start-options'

@Component
export default class PrintStartMixin extends Vue {
  printStartOptions: PrintStartOption[] = []
  printStartPending = false

  private printStartOptionsApiUrl = ''

  private get currentPrintStartOptions(): PrintStartOption[] {
    const macro = this.$typedGetters['macros/getMacroByName'](PRINT_START_OPTIONS_MACRO)

    return getPrintStartOptions(macro?.variables)
  }

  loadPrintStartOptions() {
    this.printStartOptions = this.currentPrintStartOptions
    this.printStartOptionsApiUrl = this.$typedState.config.apiUrl
  }

  private confirmPrintStartOptions(filename: string) {
    return new Promise<PrintStartOption[] | undefined>(resolve => {
      const dialog = new AppPrintStartDialog({
        parent: this.$root,
        propsData: {
          filename,
          initialOptions: this.printStartOptions
        }
      })

      dialog.$once('close', (options?: PrintStartOption[]) => {
        resolve(options)
        setTimeout(() => dialog.$destroy(), 500)
      })

      dialog.$mount()
    })
  }

  private canApplyPrintStartOptions(options: PrintStartOption[], apiUrl: string) {
    const state = this.$typedGetters['printer/getPrinterState']
    const currentOptions = this.currentPrintStartOptions

    const ready =
      apiUrl === this.$typedState.config.apiUrl &&
      this.$typedGetters['socket/getIsReady'] &&
      this.$typedGetters['printer/getKlippyReady'] &&
      state !== 'printing' &&
      state !== 'paused' &&
      options.length === currentOptions.length &&
      options.every(option => currentOptions.some(current => current.name === option.name))

    if (!ready) {
      EventBus.$emit(this.$tc('app.general.error.print_start_options_unavailable'), {
        type: 'warning'
      })
    }

    return ready
  }

  async startPrint(
    filename: string,
    showOptionsDialog = false,
    prepare?: () => Promise<unknown>
  ): Promise<boolean> {
    if (this.printStartPending) return false

    this.printStartPending = true

    try {
      if (showOptionsDialog) this.loadPrintStartOptions()

      const apiUrl = this.printStartOptionsApiUrl
      const options =
        showOptionsDialog && this.printStartOptions.length
          ? await this.confirmPrintStartOptions(filename)
          : this.printStartOptions

      if (!options) return false

      const canStart = () =>
        (!options.length && !this.currentPrintStartOptions.length) ||
        this.canApplyPrintStartOptions(options, apiUrl)

      if (!canStart()) return false

      if (prepare) {
        await prepare()

        if (!canStart()) return false
      }

      if (options.length) {
        await SocketActions.printerGcodeScript(getPrintStartOptionsGcode(options))

        if (!this.canApplyPrintStartOptions(options, apiUrl)) return false
      }

      await SocketActions.printerPrintStart(filename)

      return true
    } catch {
      // The socket client reports RPC errors to the user.
      return false
    } finally {
      this.printStartPending = false
    }
  }
}
