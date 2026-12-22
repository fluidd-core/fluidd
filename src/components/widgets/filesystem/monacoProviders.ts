import type Vue from 'vue'
import type { KlippyApp, SupportedKlipperServices } from '@/store/printer/types'
import getVueApp from '@/util/get-vue-app'

import * as monaco from 'monaco-editor/editor/editor.api'
import type {
  MonacoLanguageWorkerRequestMessage,
  MonacoLanguageWorkerResponseMessage
} from '@/workers/monacoWorkerHelpers'

import type { MonacoSymbol } from '@/workers/monacoDocumentSymbolsWorker'
import MonacoDocumentSymbolsWorker from '@/workers/monacoDocumentSymbolsWorker?worker'

import type { MonacoFoldingRange } from '@/workers/monacoFoldingRangesWorker'
import MonacoFoldingRangeWorker from '@/workers/monacoFoldingRangesWorker?worker'

import type { MonacoCodeLens } from '@/workers/monacoCodeLensWorker'
import MonacoCodeLensWorker from '@/workers/monacoCodeLensWorker?worker'

export type CodeLensSupportedService =
  | 'klipper'
  | 'moonraker'
  | 'moonraker-telegram-bot'
  | 'crowsnest'

export type DocsSectionService = CodeLensSupportedService | SupportedKlipperServices

abstract class MonacoProviderBase<T> {
  private _lastCacheKey: string | null = null
  private _lastResult: T[] = []

  protected async _getResult<U>(
    model: monaco.editor.ITextModel,
    token: monaco.CancellationToken,
    WorkerConstructor: new () => Worker,
    map: (item: U, index: number) => T
  ): Promise<T[]> {
    const cacheKey = `${model.id}@${model.getVersionId()}@${model.getLanguageId()}`

    if (this._lastCacheKey !== cacheKey) {
      const result = await this._workerWrapper<U[]>(
        WorkerConstructor,
        model.getLanguageId(),
        model.getLinesContent(),
        token
      )

      if (result == null) {
        return []
      }

      this._lastResult = result.map(map)
      this._lastCacheKey = cacheKey
    }

    return this._lastResult
  }

  private _workerWrapper<U>(
    WorkerConstructor: new () => Worker,
    language: string,
    lines: string[],
    token: monaco.CancellationToken
  ): Promise<U | undefined> {
    return new Promise<U | undefined>((resolve, reject) => {
      if (token.isCancellationRequested) {
        resolve(undefined)
        return
      }

      const worker = new WorkerConstructor()

      let tokenDispose: monaco.IDisposable | null = null

      const cleanup = () => {
        tokenDispose?.dispose()
        worker.onmessage = null
        worker.onerror = null
        worker.onmessageerror = null
        worker.terminate()
      }

      const safeResolve = (value: U | undefined) => {
        cleanup()
        resolve(value)
      }

      const safeReject = (error: unknown) => {
        cleanup()
        reject(error)
      }

      tokenDispose = token.onCancellationRequested(() => {
        safeResolve(undefined)
      })

      worker.onmessage = (event: MessageEvent<MonacoLanguageWorkerResponseMessage<U>>) => {
        const message = event.data

        switch (message.action) {
          case 'result':
            safeResolve(message.result)

            break

          case 'error':
            safeReject(message.error)

            break
        }
      }

      worker.onerror = event => {
        safeReject(new Error(event.message || 'Worker error'))
      }

      worker.onmessageerror = () => {
        safeReject(new Error('Worker message error'))
      }

      const message: MonacoLanguageWorkerRequestMessage = {
        language,
        lines
      }

      if (!token.isCancellationRequested) {
        worker.postMessage(message)
      }
    })
  }
}

export class MonacoDocumentSymbolProvider
  extends MonacoProviderBase<monaco.languages.DocumentSymbol>
  implements monaco.languages.DocumentSymbolProvider
{
  public async provideDocumentSymbols(
    model: monaco.editor.ITextModel,
    token: monaco.CancellationToken
  ): Promise<monaco.languages.DocumentSymbol[]> {
    return this._getResult<MonacoSymbol>(model, token, MonacoDocumentSymbolsWorker, section => ({
      name: section.name,
      detail: section.name,
      kind: monaco.languages.SymbolKind.Namespace,
      range: section.range,
      selectionRange: section.range,
      tags: [],
      children: section.children.map(child => ({
        name: child.name,
        detail: child.name,
        kind: monaco.languages.SymbolKind.Property,
        range: child.range,
        selectionRange: child.range,
        tags: []
      }))
    }))
  }
}

export class MonacoCodeLensProvider
  extends MonacoProviderBase<monaco.languages.CodeLens>
  implements monaco.languages.CodeLensProvider
{
  private _app: Vue

  constructor() {
    super()
    this._app = getVueApp()
  }

  public async provideCodeLenses(
    model: monaco.editor.ITextModel,
    token: monaco.CancellationToken
  ): Promise<monaco.languages.CodeLensList> {
    return {
      lenses: await this._getCodeLens(model, token),
      dispose: () => undefined
    }
  }

  private async _getCodeLens(
    model: monaco.editor.ITextModel,
    token: monaco.CancellationToken
  ): Promise<monaco.languages.CodeLens[]> {
    const { service } =
      this._app.$typedGetters['server/getConfigMapByFilename'](model.uri.path.split('/').pop()!) ??
      {}

    if (!service || !this._isCodeLensSupportedService(service)) {
      return []
    }

    const klippyApp: KlippyApp = this._app.$typedGetters['printer/getKlippyApp']
    const docsSectionService: DocsSectionService = service === 'klipper' ? klippyApp.name : service

    return this._getResult<MonacoCodeLens>(
      model,
      token,
      MonacoCodeLensWorker,
      (section, index) => ({
        range: section.range,
        id: `docs${index}`,
        command: {
          id: 'fluidd_open_docs',
          title: this._app
            .$t('app.file_system.label.view_section_documentation', {
              section: section.sectionName
            })
            .toString(),
          arguments: [service, this._getDocsSectionHash(docsSectionService, section.sectionName)]
        }
      })
    )
  }

  private _isCodeLensSupportedService(service: string): service is CodeLensSupportedService {
    return ['klipper', 'moonraker', 'moonraker-telegram-bot', 'crowsnest'].includes(service)
  }

  private _getDocsSectionHash(service: DocsSectionService, sectionName: string): string {
    switch (service) {
      case 'klipper':
        if (sectionName.startsWith('stepper_')) {
          return 'stepper'
        }

        if (/^extruder\d{0,2}$/.test(sectionName)) {
          return 'extruder'
        }

        break

      case 'danger-klipper':
        if (sectionName === 'danger_options') {
          return 'danger-options'
        }

        return this._getDocsSectionHash('klipper', sectionName)

      case 'kalico':
        if (sectionName === 'danger_options') {
          return 'danger-options'
        }

        if (sectionName === 'constants') {
          return 'configuration-references'
        }

        return this._getDocsSectionHash('klipper', sectionName)

      case 'moonraker':
        if (sectionName.startsWith('include')) {
          return 'include-directives'
        }

        break
    }

    return sectionName
  }
}

export class MonacoFoldingRangeProvider
  extends MonacoProviderBase<monaco.languages.FoldingRange>
  implements monaco.languages.FoldingRangeProvider
{
  public async provideFoldingRanges(
    model: monaco.editor.ITextModel,
    _context: monaco.languages.FoldingContext,
    token: monaco.CancellationToken
  ): Promise<monaco.languages.FoldingRange[]> {
    return this._getResult<MonacoFoldingRange>(model, token, MonacoFoldingRangeWorker, range => ({
      start: range.start,
      end: range.end,
      kind:
        range.kind === 'comment'
          ? monaco.languages.FoldingRangeKind.Comment
          : monaco.languages.FoldingRangeKind.Region
    }))
  }
}
