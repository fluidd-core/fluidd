import type { HistoryItem } from './types'

const historyItemCache = new WeakMap<Moonraker.History.Job, HistoryItem>()

export const toHistoryItem = (
  job: Moonraker.History.Job,
  getStringArray: (value: string) => string[]
): HistoryItem => {
  const cached = historyItemCache.get(job)

  if (cached) {
    return cached
  }

  const { metadata, ...restOfJob } = job
  const { filament_name, filament_type, ...restOfMetadata } = metadata

  const item: HistoryItem = {
    ...restOfJob,
    metadata: restOfMetadata
  }

  if (filament_name != null) {
    item.metadata.filament_name = getStringArray(filament_name)
  }

  if (filament_type != null) {
    item.metadata.filament_type = getStringArray(filament_type)
  }

  Object.freeze(item.metadata)
  Object.freeze(item)
  historyItemCache.set(job, item)

  return item
}
