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
