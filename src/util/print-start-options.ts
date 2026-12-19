export const PRINT_START_OPTIONS_MACRO = '_VALUE_START_PRINT'

export interface PrintStartOption {
  name: string
  label: string
  value: 0 | 1
}

export const getPrintStartOptions = (variables?: Record<string, unknown>): PrintStartOption[] => {
  if (!variables) return []

  return Object.entries(variables).flatMap(([name, value]) => {
    if (
      !/^[a-z_][a-z0-9_]*$/.test(name) ||
      name.endsWith('_label') ||
      (value !== 0 && value !== 1)
    ) {
      return []
    }

    const label = variables[`${name}_label`]

    if (typeof label !== 'string' || !label.trim()) return []

    return [{ name, label: label.trim(), value }]
  })
}

export const getPrintStartOptionsGcode = (options: PrintStartOption[]) =>
  options
    .map(
      ({ name, value }) =>
        `SET_GCODE_VARIABLE MACRO=${PRINT_START_OPTIONS_MACRO} VARIABLE=${name} VALUE=${value}`
    )
    .join('\n')
