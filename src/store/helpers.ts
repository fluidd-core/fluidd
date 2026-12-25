import type { Dispatch } from 'vuex'
import { SocketActions } from '@/api/socketActions'
import i18n from '@/plugins/i18n'
import getFilePaths from '@/util/get-file-paths'
import { isMoonrakerNotFoundError } from '@/util/is-moonraker-error'
import type { AppPushNotification } from './notifications/types'
import type { KlippyApp } from './printer/types'
import type { RootState } from './types'

const isTmc = (item: string): item is Klipper.TmcKey => /^tmc\d{4} /.test(item)

export const handleTrinamicDriversChange = (
  payload: Partial<Klipper.PrinterState>,
  state: RootState,
  dispatch: Dispatch,
  getters: any
) => {
  for (const item in payload) {
    if (
      isTmc(item) &&
      payload[item]?.drv_status?.otpw != null &&
      state.printer.printer?.[item]?.drv_status?.otpw == null &&
      state.config.uiSettings.warnings.warnOnStepperDriverOverheating
    ) {
      const name = item.trim().split(/\s+/).pop() || ''

      const klippyApp: KlippyApp = getters.getKlippyApp

      const notification: AppPushNotification = {
        id: `${item}-otpw`,
        title: i18n.t('app.printer.title.stepper_driver_overheating', { name }).toString(),
        description: i18n.t('app.printer.msg.possible_print_failure').toString(),
        to: i18n
          .t('app.printer.url.stepper_driver_overheating', { klipperDomain: klippyApp.domain })
          .toString(),
        type: 'error',
        snackbar: true,
        merge: true,
        clear: true,
        noCount: true
      }

      dispatch('notifications/pushNotification', notification, { root: true })
    }
  }
}

export const handlePrintStateChange = (
  payload: Partial<Klipper.PrinterState>,
  state: RootState,
  dispatch: Dispatch
) => {
  // For every notify - if print_stats.state changes from standby -> printing,
  // then record an entry in our print history.
  // If the state changes from printing -> complete, then record the finish time.
  if (payload.print_stats?.state != null) {
    const currentPrintState = state.printer.printer.print_stats?.state

    if (currentPrintState !== 'printing' && payload.print_stats.state === 'printing') {
      // This is a new print starting...
      dispatch('printer/onPrintStart', payload, { root: true })
    } else if (currentPrintState === 'printing' && payload.print_stats.state === 'complete') {
      // This is a completed print...
      dispatch('printer/onPrintEnd', payload, { root: true })
    } else if (currentPrintState === 'printing' && payload.print_stats.state === 'standby') {
      // This is a cancelled print...
      dispatch('printer/onPrintEnd', payload, { root: true })
    }
  }
}

export const handleCurrentFileChange = (
  payload: Partial<Klipper.PrinterState>,
  state: RootState
) => {
  if (
    payload.print_stats?.filename &&
    payload.print_stats.filename !== state.printer.printer.print_stats?.filename
  ) {
    const { rootPath, filename } = getFilePaths(payload.print_stats.filename, 'gcodes')

    const pathContent = state.files.pathContent[rootPath]

    // If the file is not known, then update the file metadata
    if (pathContent == null || !pathContent.files.some(file => file.filename === filename)) {
      SocketActions.serverFilesMetadata(payload.print_stats.filename, {
        suppressError: isMoonrakerNotFoundError
      })
    }
  }
}
