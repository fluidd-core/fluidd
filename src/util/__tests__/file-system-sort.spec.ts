import type { FileBrowserEntry } from '@/store/files/types'
import { getObjectProperty, sortFileBrowserEntries } from '../file-system-sort'

const dir = (dirname: string, modified = 100): FileBrowserEntry => ({
  type: 'directory',
  name: dirname,
  dirname,
  modified,
  size: 0,
  permissions: 'rw'
})

const file = (
  filename: string,
  modified = 100,
  size = 10,
  extra: Record<string, unknown> = {}
): FileBrowserEntry => ({
  type: 'file',
  name: filename,
  filename,
  extension: filename.includes('.') ? filename.substring(filename.lastIndexOf('.')) : '',
  path: '',
  modified,
  size,
  permissions: 'rw',
  ...extra
})

describe('getObjectProperty', () => {
  it('reads flat and nested properties', () => {
    const entry = { name: 'cube.gcode', history: { status: 'completed' } }

    expect(getObjectProperty(entry, 'name')).toBe('cube.gcode')
    expect(getObjectProperty(entry, 'history.status')).toBe('completed')
    expect(getObjectProperty(entry, 'missing.nested')).toBeUndefined()
    expect(getObjectProperty(null, 'name')).toBeUndefined()
  })
})

describe('sortFileBrowserEntries', () => {
  it('keeps directories before files regardless of sort order', () => {
    const items = [file('a.gcode', 500), dir('z_dir', 10), file('b.gcode', 100), dir('a_dir', 50)]

    const sorted = sortFileBrowserEntries(items, ['modified'], [true], 'en', 'default')

    expect(sorted.map(i => i.name)).toEqual(['a_dir', 'z_dir', 'a.gcode', 'b.gcode'])
  })

  it('sorts numerically by size and handles descending order', () => {
    const items = [file('b.gcode', 1, 200), file('a.gcode', 1, 50), file('c.gcode', 1, 1000)]

    expect(
      sortFileBrowserEntries(items, ['size'], [false], 'en', 'default').map(i => i.name)
    ).toEqual(['a.gcode', 'b.gcode', 'c.gcode'])

    expect(
      sortFileBrowserEntries(items, ['size'], [true], 'en', 'default').map(i => i.name)
    ).toEqual(['c.gcode', 'b.gcode', 'a.gcode'])
  })

  it('supports numeric-prefix and version sorting', () => {
    const items = [file('10_part.gcode'), file('2_part.gcode'), file('alpha.gcode')]

    expect(
      sortFileBrowserEntries(items, ['name'], [false], 'en', 'numeric-prefix').map(i => i.name)
    ).toEqual(['2_part.gcode', '10_part.gcode', 'alpha.gcode'])

    const versionItems = [file('part_v10.gcode'), file('part_v2.gcode'), file('part_v1.gcode')]

    expect(
      sortFileBrowserEntries(versionItems, ['name'], [false], 'en', 'version').map(i => i.name)
    ).toEqual(['part_v1.gcode', 'part_v2.gcode', 'part_v10.gcode'])
  })

  it('supports nested history columns', () => {
    const items = [
      file('a.gcode', 1, 10, { history: { total_duration: 30 } }),
      file('b.gcode', 1, 10, { history: { total_duration: 120 } }),
      file('c.gcode', 1, 10, { history: { total_duration: 10 } })
    ]

    expect(
      sortFileBrowserEntries(items, ['history.total_duration'], [true], 'en', 'default').map(
        i => i.name
      )
    ).toEqual(['b.gcode', 'a.gcode', 'c.gcode'])
  })
})
