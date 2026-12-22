import type { IRange } from 'monaco-editor/editor/editor.api'
import {
  getFirstNonWhitespaceColumn,
  getLastNonWhitespaceColumn,
  handleLanguageRequests,
  type ReduceState
} from './monacoWorkerHelpers'

export type MonacoCodeLens = {
  sectionName: string
  range: IRange
}

const klipperConfigCodeLens = (lines: string[]): MonacoCodeLens[] => {
  return lines.reduce<ReduceState<MonacoCodeLens>>(
    (state, lineContent, index) => {
      const section = /^\s*\[([^\]]+)\]/.exec(lineContent)

      if (section) {
        const lineNumber = index + 1

        state.result.push(
          (state.current = {
            sectionName: section[1].split(' ', 1)[0],
            range: {
              startLineNumber: lineNumber,
              startColumn: getFirstNonWhitespaceColumn(lineContent),
              endLineNumber: lineNumber,
              endColumn: getLastNonWhitespaceColumn(lineContent)
            }
          })
        )
      } else {
        const isNotComment = /^\s*[^#;\s]/.test(lineContent)

        if (isNotComment && state.current) {
          state.current.range = {
            ...state.current.range,
            endLineNumber: index + 1,
            endColumn: getLastNonWhitespaceColumn(lineContent)
          }
        }
      }

      return state
    },
    { result: [] }
  ).result
}

handleLanguageRequests('MonacoCodeLens', {
  'klipper-config': klipperConfigCodeLens,
  'moonraker-config': klipperConfigCodeLens
})
