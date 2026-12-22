// All editor features (find, folding, hover, quick access, iPad keyboard, …).
// Full list of features on 'monaco-editor/esm/metadata.js'
import 'monaco-editor/features/register.all.js'

import 'monaco-editor/language/css/monaco.contribution'
import 'monaco-editor/language/json/monaco.contribution'
import 'monaco-editor/languages/definitions/css/register.js'
import 'monaco-editor/languages/definitions/less/register.js'
import 'monaco-editor/languages/definitions/markdown/register.js'
import 'monaco-editor/languages/definitions/scss/register.js'

import EditorWorker from 'monaco-editor/editor/editor.worker?worker'
import CssWorker from 'monaco-editor/language/css/css.worker?worker'
import JsonWorker from 'monaco-editor/language/json/json.worker?worker'

import * as monaco from 'monaco-editor/editor/editor.api'

import getVueApp from '@/util/get-vue-app'

import type { KlippyApp } from '@/store/printer/types'

import * as gcodeMonarchLanguage from '@/monaco/language/gcode.monarch'
import * as klipperConfigMonarchLanguage from '@/monaco/language/klipper-config.monarch'
import logMonarchLanguage from '@/monaco/language/log.monarch'
import * as moonrakerConfigMonarchLanguage from '@/monaco/language/moonraker-config.monarch'
import {
  type CodeLensSupportedService,
  MonacoCodeLensProvider,
  MonacoDocumentSymbolProvider,
  MonacoFoldingRangeProvider
} from './monacoProviders'

self.MonacoEnvironment = {
  getWorker(_: string, label: string) {
    switch (label) {
      case 'json':
        return new JsonWorker()
      case 'css':
      case 'scss':
      case 'less':
        return new CssWorker()
      default:
        return new EditorWorker()
    }
  }
}

function setupMonaco() {
  monaco.languages.register({
    id: 'gcode',
    extensions: ['.gcode', '.g', '.gc', '.gco', '.ufp', '.nc']
  })
  monaco.languages.register({ id: 'klipper-config', extensions: ['.cfg'] })
  monaco.languages.register({ id: 'moonraker-config', extensions: ['.conf'] })
  monaco.languages.register({ id: 'log', extensions: ['.log'] })

  monaco.languages.setLanguageConfiguration('gcode', gcodeMonarchLanguage.conf)
  monaco.languages.setLanguageConfiguration('klipper-config', klipperConfigMonarchLanguage.conf)
  monaco.languages.setLanguageConfiguration('moonraker-config', moonrakerConfigMonarchLanguage.conf)

  monaco.languages.setMonarchTokensProvider('gcode', gcodeMonarchLanguage.language)
  monaco.languages.setMonarchTokensProvider('klipper-config', klipperConfigMonarchLanguage.language)
  monaco.languages.setMonarchTokensProvider(
    'moonraker-config',
    moonrakerConfigMonarchLanguage.language
  )
  monaco.languages.setMonarchTokensProvider('log', logMonarchLanguage)

  const app = getVueApp()

  monaco.editor.registerCommand(
    'fluidd_open_docs',
    (_, service: CodeLensSupportedService, hash: string) => {
      const klippyApp: KlippyApp = app.$typedGetters['printer/getKlippyApp']
      const serviceKey = service.replace(/-/g, '_')

      const url = app
        .$t(`app.file_system.url.${serviceKey}_config`, {
          hash,
          klipperDomain: klippyApp.domain
        })
        .toString()

      window.open(url, '_blank', 'noopener,noreferrer')
    }
  )

  monaco.languages.registerDocumentSymbolProvider(
    ['klipper-config', 'moonraker-config'],
    new MonacoDocumentSymbolProvider()
  )

  monaco.languages.registerCodeLensProvider(
    ['klipper-config', 'moonraker-config'],
    new MonacoCodeLensProvider()
  )

  monaco.languages.registerFoldingRangeProvider(
    ['klipper-config', 'moonraker-config', 'gcode'],
    new MonacoFoldingRangeProvider()
  )

  monaco.editor.defineTheme('light-converted', {
    base: 'vs',
    inherit: true,
    rules: [
      { token: 'comment.control.save-config', foreground: '7b2fbe', fontStyle: 'italic' },
      { token: 'entity.name.section', foreground: '267f99', fontStyle: 'bold' },
      { token: 'variable.name', foreground: '0070c1' },
      { token: 'delimiter', foreground: '666666' },
      { token: 'constant.language', foreground: '0000ff' },
      { token: 'string', foreground: 'a31515' },
      { token: 'comment', foreground: '008000', fontStyle: 'italic' },
      { token: 'tag', foreground: '767676' },
      { token: 'keyword.command.g', foreground: '267f99', fontStyle: 'bold' },
      { token: 'keyword.command.m', foreground: '267f99', fontStyle: 'bold' },
      { token: 'keyword.command.n', foreground: '767676' },
      { token: 'keyword.command', foreground: '0070c1', fontStyle: 'bold' },
      { token: 'keyword.macro', foreground: '0070c1', fontStyle: 'bold' },
      { token: 'keyword.param.e', foreground: '267f99' },
      { token: 'keyword.param.i', foreground: '267f99' },
      { token: 'keyword.param.j', foreground: '267f99' },
      { token: 'keyword.param.k', foreground: '267f99' },
      { token: 'keyword.param.x', foreground: '267f99' },
      { token: 'keyword.param.y', foreground: '267f99' },
      { token: 'keyword.param.z', foreground: '267f99' },
      { token: 'keyword.param.f', foreground: 'a31515' },
      { token: 'keyword.param.p', foreground: '7b2fbe' },
      { token: 'keyword.param.s', foreground: '7b2fbe' },
      { token: 'keyword.param.t', foreground: '7b2fbe' },
      { token: 'keyword.param', foreground: '0070c1' },
      { token: 'operator', foreground: '767676' },
      { token: 'string.quote', foreground: 'a31515' },
      { token: 'markup.deleted', foreground: 'a31515' },
      { token: 'markup.inserted', foreground: '098658' },
      { token: 'markup.changed', foreground: '0451a5' },
      { token: 'delimiter.jinja', foreground: 'af00db' },
      { token: 'keyword.control.jinja', foreground: 'af00db' },
      { token: 'variable.jinja', foreground: '001080' },
      { token: 'number.jinja', foreground: '098658' }
    ],
    colors: {}
  })
  monaco.editor.defineTheme('dark-converted', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment.control.save-config', foreground: 'c586c0', fontStyle: 'italic' },
      { token: 'entity.name.section', foreground: '4ec9b0', fontStyle: 'bold' },
      { token: 'variable.name', foreground: '9cdcfe' },
      { token: 'delimiter', foreground: '808080' },
      { token: 'constant.language', foreground: '569cd6' },
      { token: 'string', foreground: 'ce9178' },
      { token: 'comment', foreground: '6a9955', fontStyle: 'italic' },
      { token: 'tag', foreground: '808080' },
      { token: 'keyword.command.g', foreground: '4ec9b0', fontStyle: 'bold' },
      { token: 'keyword.command.m', foreground: '4ec9b0', fontStyle: 'bold' },
      { token: 'keyword.command.n', foreground: '808080' },
      { token: 'keyword.command', foreground: '9cdcfe', fontStyle: 'bold' },
      { token: 'keyword.macro', foreground: '9cdcfe', fontStyle: 'bold' },
      { token: 'keyword.param.e', foreground: '4ec9b0' },
      { token: 'keyword.param.i', foreground: '4ec9b0' },
      { token: 'keyword.param.j', foreground: '4ec9b0' },
      { token: 'keyword.param.k', foreground: '4ec9b0' },
      { token: 'keyword.param.x', foreground: '4ec9b0' },
      { token: 'keyword.param.y', foreground: '4ec9b0' },
      { token: 'keyword.param.z', foreground: '4ec9b0' },
      { token: 'keyword.param.f', foreground: 'ce9178' },
      { token: 'keyword.param.p', foreground: 'c586c0' },
      { token: 'keyword.param.s', foreground: 'c586c0' },
      { token: 'keyword.param.t', foreground: 'c586c0' },
      { token: 'keyword.param', foreground: '9cdcfe' },
      { token: 'operator', foreground: 'd4d4d4' },
      { token: 'string.quote', foreground: 'ce9178' },
      { token: 'markup.deleted', foreground: 'f27983' },
      { token: 'markup.inserted', foreground: 'a6cc70' },
      { token: 'markup.changed', foreground: '77a8d9' },
      { token: 'delimiter.jinja', foreground: 'c586c0' },
      { token: 'keyword.control.jinja', foreground: 'c586c0' },
      { token: 'variable.jinja', foreground: '9cdcfe' },
      { token: 'number.jinja', foreground: 'b5cea8' }
    ],
    colors: {
      'editor.background': '#28282b',
      'editor.lineHighlightBackground': '#3a3a3e',
      'minimap.background': '#28282b'
    }
  })
}

setupMonaco()

export default monaco
