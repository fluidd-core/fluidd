import type { HistoryItem } from '../history/types'
import type { AppDirectory, AppFile, AppFileMeta, AppFileWithMeta } from './types'

export const DEFAULT_GCODES_ACCEPTS = ['.gcode', '.g', '.gc', '.gco', '.ufp', '.nc']

export const getTimelapseThumbnailFiles = (
  root: string,
  files: readonly Moonraker.Files.File[]
): Set<string> | undefined => {
  if (root !== 'timelapse') {
    return undefined
  }

  return new Set(files.map(file => file.filename).filter(filename => filename.endsWith('.jpg')))
}

interface CachedFileEntry {
  path: string
  history: HistoryItem | undefined
  timelapseThumb: string | undefined
  item: AppFile | AppFileWithMeta
}

const dirEntryCache = new WeakMap<Moonraker.Files.Dir, AppDirectory>()
const fileEntryCache = new WeakMap<Moonraker.Files.File, CachedFileEntry>()

export const toAppDirectoryEntry = (dir: Moonraker.Files.Dir): AppDirectory => {
  const cached = dirEntryCache.get(dir)

  if (cached) {
    return cached
  }

  const item: AppDirectory = Object.freeze({
    ...dir,
    type: 'directory',
    name: dir.dirname
  })

  dirEntryCache.set(dir, item)

  return item
}

export const toAppFileEntry = (
  file: Moonraker.Files.File | Moonraker.Files.FileWithMeta,
  pathFilename: string,
  historyByIdMap: Map<string, HistoryItem> | undefined,
  timelapseThumbnailFiles: Set<string> | undefined,
  getStringArray: (value: string) => string[]
): AppFile | AppFileWithMeta => {
  const history = 'job_id' in file && file.job_id ? historyByIdMap?.get(file.job_id) : undefined

  const extensionIndex = file.filename.lastIndexOf('.')
  const extension = extensionIndex > -1 ? file.filename.substring(extensionIndex) : ''

  let timelapseThumb: string | undefined

  if (timelapseThumbnailFiles && extension !== '.jpg') {
    const expectedThumbnailFile = `${file.filename.slice(0, -extension.length)}.jpg`

    if (timelapseThumbnailFiles.has(expectedThumbnailFile)) {
      timelapseThumb = expectedThumbnailFile
    }
  }

  const cached = fileEntryCache.get(file)

  if (
    cached &&
    cached.path === pathFilename &&
    cached.history === history &&
    cached.timelapseThumb === timelapseThumb
  ) {
    return cached.item
  }

  const metadata: Partial<AppFileMeta> & Pick<AppFileWithMeta, 'history'> = {}

  if (history !== undefined) {
    metadata.history = history
  }

  if ('filament_name' in file && file.filament_name) {
    metadata.filament_name = getStringArray(file.filament_name)
  }

  if ('filament_type' in file && file.filament_type) {
    metadata.filament_type = getStringArray(file.filament_type)
  }

  if (timelapseThumb) {
    metadata.thumbnails = [
      {
        // we have no data regarding the thumbnail other than it's URL, but setting it is mandatory...
        height: 0,
        width: 0,
        size: 0,
        relative_path: timelapseThumb
      }
    ]
  }

  const item: AppFile | AppFileWithMeta = Object.freeze({
    ...file,
    ...metadata,
    type: 'file',
    name: file.filename,
    extension,
    path: pathFilename
  })

  fileEntryCache.set(file, {
    path: pathFilename,
    history,
    timelapseThumb,
    item
  })

  return item
}
