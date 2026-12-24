import Vue from 'vue'
import { Component } from 'vue-property-decorator'
import { SocketActions } from '@/api/socketActions'
import type { AppFile, AppFileWithMeta } from '@/store/files/types'
import getFilePaths from '@/util/get-file-paths'
import { isMoonrakerNotFoundError, isMoonrakerError } from '@/util/is-moonraker-error'

// Shared by all components, as prints can be requested from several at once
let abortController: AbortController | undefined

@Component
export default class PrintStartMixin extends Vue {
  /**
   * Opens the dialog this print needs first (AFC, MMU or spool selection),
   * or starts it right away when it needs none.
   *
   * @param pathFilename Path relative to the gcodes root.
   */
  async requestPrint(pathFilename: string) {
    abortController?.abort()
    abortController = new AbortController()

    const { signal } = abortController
    const { rootPath, filename } = getFilePaths(pathFilename, 'gcodes')
    const { AFC, mmu } = this.$typedState.printer.printer
    const afcEnabled = AFC != null
    const mmuEnabled = mmu?.enabled === true

    const getFile = (): AppFile | AppFileWithMeta | undefined =>
      this.$typedGetters['files/getFile'](rootPath, filename)

    const getFileWithMetadata = async () => {
      const file = getFile()

      // Files with metadata always have job_id
      if ((!afcEnabled && !mmuEnabled) || (file != null && 'job_id' in file)) {
        return file
      }

      try {
        await SocketActions.serverFilesMetadata(pathFilename, {
          suppressError: isMoonrakerNotFoundError,
          signal
        })
      } catch (error) {
        // Carry on without metadata, unless the connection was lost
        if (!signal.aborted && !isMoonrakerError(error)) throw error
      }

      return getFile()
    }

    const file = await getFileWithMetadata()

    // Another print was requested, or a dialog was opened, in the meantime
    if (
      signal.aborted ||
      this.$typedState.afc.dialog.show ||
      this.$typedState.mmu.dialog.show ||
      this.$typedState.spoolman.dialog.show
    ) {
      return
    }

    const dialogState = { show: true, filename: pathFilename }

    // Shown for both single and multi-color prints, so lanes can be remapped before starting.
    // Without metadata we can't tell if lanes are needed, so open it anyway
    if (
      afcEnabled &&
      (file == null || !('job_id' in file) || file.filament_weights?.some(weight => weight > 0))
    ) {
      this.$typedCommit('afc/setDialogState', dialogState)
      return
    }

    // Gate -2 is the bypass
    if (
      mmuEnabled &&
      file != null &&
      'referenced_tools' in file &&
      ((file.referenced_tools?.length ?? 1) > 1 || mmu.gate !== -2)
    ) {
      this.$typedCommit('mmu/setDialogState', dialogState)
      return
    }

    if (
      this.$typedGetters['spoolman/getAvailable'] &&
      this.$typedState.config.uiSettings.spoolman.autoSpoolSelectionDialog
    ) {
      this.$typedCommit('spoolman/setDialogState', dialogState)
      return
    }

    await this.startPrint(pathFilename)
  }

  /**
   * Starts the print, then shows the dashboard. Rejects if the start fails.
   *
   * @param signal Only ends the `await`, a start already sent still runs.
   */
  async startPrint(pathFilename: string, signal?: AbortSignal) {
    await SocketActions.printerPrintStart(pathFilename, { signal })

    if (this.$route.name !== 'home') {
      this.$router.push({ name: 'home' })
    }
  }
}
