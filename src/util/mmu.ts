type Sections = Partial<Record<string, Record<string, unknown>>>

export const mmuEffectiveConfig = (
  settings: Sections,
  changes: Sections,
  unitName: string
): Record<string, unknown> => {
  const toolhead = settings[`mmu_unit ${unitName}`.toLowerCase()]?.toolhead
  const sections = ['mmu', 'mmu_parameters', `mmu_unit_parameters ${unitName}`.toLowerCase()]
  if (typeof toolhead === 'string') sections.push(`mmu_toolhead ${toolhead}`.toLowerCase())

  return Object.assign(
    {},
    ...sections.map(section => ({ ...settings[section], ...changes[section] }))
  )
}

export const SENSOR_ENTRY = 'mmu_entry'
export const SENSOR_EXIT = 'mmu_exit'
export const SENSOR_SHARED_EXIT = 'mmu_shared_exit'

const V3_SENSOR_NAMES: Record<string, string> = {
  [SENSOR_ENTRY]: 'mmu_pre_gate',
  [SENSOR_EXIT]: 'mmu_gear',
  [SENSOR_SHARED_EXIT]: 'mmu_gate'
}

export const mmuSensorKey = (
  sensors: Record<string, boolean | null> | undefined,
  name: string
): string | undefined => {
  if (!sensors) return undefined
  if (name in sensors) return name

  const v3Name = V3_SENSOR_NAMES[name]

  return v3Name !== undefined && v3Name in sensors ? v3Name : undefined
}

export const mmuEndstopName = (endstop: string): string =>
  Object.entries(V3_SENSOR_NAMES).find(([, v3Name]) => v3Name === endstop)?.[0] ?? endstop

export interface MmuBufferStatus {
  modelled?: number | null
  tension?: boolean | null
  compression?: boolean | null
  range?: number
  maxRange?: number
  springState?: string
}

export function mmuHasBuffer(
  state: string | null | undefined,
  unitConfig: Record<string, unknown> | undefined,
  hasSensors: boolean
) {
  if (state === null || state === 'unavailable') return false
  if (unitConfig) return mmuBufferName(unitConfig) !== undefined

  return hasSensors
}

export function mmuBufferName(unitConfig: Record<string, unknown> | undefined) {
  const buffer = unitConfig?.buffer

  return typeof buffer === 'string' && buffer !== '' ? buffer : undefined
}

export function mmuBufferArrows(
  tension: boolean | null | undefined,
  compression: boolean | null | undefined,
  state: string
) {
  // Happy Hare 3.x: a proportional buffer has no switches
  if (tension === undefined && compression === undefined) {
    if (state === 'tension') return 'tension'
    if (state === 'compressed') return 'compression'
  }
  if (tension && compression) return 'neutral'
  if (tension) return 'tension'
  if (compression) return 'compression'

  return ''
}

export function mmuBufferLabel(
  state: string | null | undefined,
  tension: boolean | null | undefined,
  compression: boolean | null | undefined
) {
  if (state === 'tension') return 'tension'
  if (state === 'compressed') return 'compression'
  if (state === 'neutral') return tension && compression ? 'neutral' : ''
  if (state === 'inactive' || state === 'disabled') return state

  return ''
}

export function mmuBufferPiston(buffer: MmuBufferStatus) {
  const maximum = Math.max(0, buffer.maxRange ?? buffer.range ?? 1) || 1
  const range = Math.min(maximum, Math.max(0, buffer.range ?? maximum))
  const center = maximum / 2

  let position = Math.max(0, Math.min(maximum, center + ((buffer.modelled ?? 0) * range) / 2))
  // a switch sits at the end of the range, a buffer sprung that way rests at the end of its travel
  const tensionEnd = buffer.springState === 'tension' ? 0 : center - range / 2
  const compressionEnd = buffer.springState === 'compression' ? maximum : center + range / 2
  if (buffer.tension && !buffer.compression) position = Math.min(position, tensionEnd)
  if (buffer.compression && !buffer.tension) position = Math.max(position, compressionEnd)

  return position / maximum
}
