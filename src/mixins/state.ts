import Vue from 'vue'
import { Component } from 'vue-property-decorator'
import { SocketActions } from '@/api/socketActions'
import type { Macro } from '@/store/macros/types'
import type { PrinterStatus } from '@/store/printer/types'
import { gcode, gcodeCommandBuilder } from '@/util/gcode-helpers'

@Component
export default class StateMixin extends Vue {
  get socketInitializing(): boolean {
    return this.$typedGetters['socket/getIsInitializing']
  }

  get socketDisconnected(): boolean {
    return this.$typedGetters['socket/getIsDisconnected']
  }

  get socketConnected(): boolean {
    return this.$typedGetters['socket/getIsConnected']
  }

  get socketAuthenticating(): boolean {
    return this.$typedGetters['socket/getIsAuthenticating']
  }

  get socketReady(): boolean {
    return this.$typedGetters['socket/getIsReady']
  }

  get klippyReady(): boolean {
    return this.$typedGetters['printer/getKlippyReady']
  }

  get klippyConnected(): boolean {
    return this.$typedGetters['printer/getKlippyConnected']
  }

  get hasWarnings(): boolean {
    return this.$typedGetters['printer/getHasWarnings']
  }

  get klippyState(): string {
    return this.$typedGetters['printer/getKlippyState']
  }

  get klippyStateMessage(): string {
    return this.$typedGetters['printer/getKlippyStateMessage']
  }

  // Return the printer state
  get printerState(): PrinterStatus {
    return this.$typedGetters['printer/getPrinterState']
  }

  // Returns a boolean indicating if the printer is busy.
  get printerBusy(): boolean {
    if (!this.klippyReady) {
      return false
    }

    const printerState = this.printerState

    return printerState === 'printing' || printerState === 'paused' || printerState === 'busy'
  }

  // Returns a boolean indicating if the printer is paused.
  get printerPaused(): boolean {
    return this.klippyReady && this.printerState === 'paused'
  }

  /**
   * Returns a boolean indicating of the printer is printing.
   * (versus busy in some other way...)
   */
  get printerPrinting(): boolean {
    return this.klippyReady && this.printerState === 'printing'
  }

  get printerPoweredOff(): boolean {
    if (this.klippyConnected) {
      return false
    }

    const printerPowerDevice: string =
      this.$typedState.config.uiSettings.general.printerPowerDevice ?? 'printer'

    const device: Moonraker.Power.Device | undefined =
      this.$typedGetters['power/getDeviceByName'](printerPowerDevice)

    return device?.status === 'off'
  }

  /**
   * Indicates if we have a valid wait(s).
   * Supports a single string or a list of.
   */
  hasWait(wait: string | string[]): boolean {
    return this.$typedGetters['wait/hasWait'](wait)
  }

  /**
   * Indicates if we have any waits.
   */
  get hasWaits(): boolean {
    return this.$typedGetters['wait/hasWaits']
  }

  /**
   * Indicates if we have any waits prefixed by.
   */
  hasWaitsBy(prefix: string): boolean {
    return this.$typedGetters['wait/hasWaitsBy'](prefix)
  }

  /**
   * Send a gcode script.
   */
  sendGcode(script: string, wait?: string) {
    SocketActions.printerGcodeScript(script, {
      wait
    })
    this.addConsoleEntry(script)
  }

  sendMoveGcode(
    movement: { X?: number; Y?: number; Z?: number },
    rate: number,
    absolute = false,
    wait?: string
  ) {
    const macro: Macro | undefined =
      this.$typedGetters['macros/getMacroByName']('_CLIENT_LINEAR_MOVE')

    const params = {
      ...movement,
      F: rate * 60
    }

    const script = macro
      ? gcodeCommandBuilder('_CLIENT_LINEAR_MOVE', {
          ...params,
          ABSOLUTE: absolute && 1
        })
      : `SAVE_GCODE_STATE NAME=_ui_movement
${absolute ? 'G90' : 'G91'}
${gcodeCommandBuilder('G1', params)}
RESTORE_GCODE_STATE NAME=_ui_movement`

    this.sendGcode(script, wait)
  }

  sendExtrudeGcode(amount: number, rate: number, wait?: string) {
    const macro: Macro | undefined =
      this.$typedGetters['macros/getMacroByName']('_CLIENT_LINEAR_MOVE')

    const script = macro
      ? gcode`_CLIENT_LINEAR_MOVE E=${amount} F=${rate * 60}`
      : gcode`SAVE_GCODE_STATE NAME=_ui_retract
M83
G1 E${amount} F${rate * 60}
RESTORE_GCODE_STATE NAME=_ui_retract`

    this.sendGcode(script, wait)
  }

  addConsoleEntry(message: string) {
    this.$typedDispatch('console/onAddConsoleEntry', { message, type: 'command' })
  }

  async emergencyStop() {
    const confirmOnEstop: boolean = this.$typedState.config.uiSettings.general.confirmOnEstop

    const result =
      !confirmOnEstop ||
      (await this.$confirm(this.$tc('app.general.simple_form.msg.confirm_emergency_stop')))

    if (result) {
      SocketActions.printerEmergencyStop()
    }
  }

  async cancelPrint() {
    const result = await this.$confirm(this.$tc('app.general.simple_form.msg.confirm_cancel_print'))

    if (result) {
      SocketActions.printerPrintCancel()
      this.addConsoleEntry('CANCEL_PRINT')
    }
  }

  pausePrint() {
    SocketActions.printerPrintPause()
    this.addConsoleEntry('PAUSE')
  }

  resumePrint() {
    SocketActions.printerPrintResume()
    this.addConsoleEntry('RESUME')
  }

  homeAll() {
    this.sendGcode('G28', this.$waits.onHomeAll)
  }
}
