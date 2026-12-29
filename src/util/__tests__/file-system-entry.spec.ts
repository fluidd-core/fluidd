/**
 * @vitest-environment jsdom
 */
import { getFilesWithPathFromHTMLInputElement } from '../file-system-entry'

const createFile = (name: string, webkitRelativePath = '') => {
  const file = new File(['G28'], name)

  Object.defineProperty(file, 'webkitRelativePath', { value: webkitRelativePath })

  return file
}

const createInput = (files: File[], staleFile?: File) => {
  const input = document.createElement('input')

  input.type = 'file'

  const webkitEntries = staleFile
    ? [
        {
          isFile: true,
          isDirectory: false,
          name: staleFile.name,
          file: (resolve: FileCallback) => resolve(staleFile)
        }
      ]
    : []

  Object.defineProperties(input, {
    files: { value: files },
    webkitEntries: { value: webkitEntries }
  })

  return input
}

describe('getFilesWithPathFromHTMLInputElement', () => {
  it('Returns the selected files', () => {
    const a = createFile('a.gcode')
    const b = createFile('b.gcode')

    expect(getFilesWithPathFromHTMLInputElement(createInput([a, b]))).toEqual([
      { file: a, path: '' },
      { file: b, path: '' }
    ])
  })

  it('Ignores stale webkitEntries from a previous selection', () => {
    const previous = createFile('a.gcode')
    const current = createFile('b.gcode')

    const files = getFilesWithPathFromHTMLInputElement(createInput([current], previous))

    expect(files?.map(({ file }) => file.name)).toEqual(['b.gcode'])
  })

  it('Keeps the path of files from a selected folder', () => {
    const file = createFile('a.gcode', 'folder/sub/a.gcode')

    expect(getFilesWithPathFromHTMLInputElement(createInput([file]))).toEqual([
      { file, path: 'folder/sub' }
    ])
  })

  it('Returns undefined when nothing is selected', () => {
    expect(getFilesWithPathFromHTMLInputElement(createInput([]))).toBeUndefined()
  })
})
