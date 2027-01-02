import isKeyOf from './is-key-of'

const basicGcodeCommandRegexp = /^[gm]\d+$/i
const quotableCharsRegexp = /[ '"#;=\\]/
const controlCharsRegexp = /\p{Cc}+/gu

export type GcodeParamValueType = number | string | false | null | undefined
export type GcodeParamValue =
  | GcodeParamValueType
  | { value: GcodeParamValueType; keepEmpty?: boolean }

export const rawGcodeCommands = {
  M117: 'Message',
  M118: 'Message',
  M23: 'Filename'
}

export const getParamNameForRawGcodeCommand = (commandName: string) => {
  return isKeyOf(commandName, rawGcodeCommands) && rawGcodeCommands[commandName]
}

export const isBasicGcodeCommand = (commandName: string) => {
  return basicGcodeCommandRegexp.test(commandName)
}

// Klipper splits scripts on newlines before parsing quotes, so quoting can't protect these
const replaceControlChars = (value: string) => value.replace(controlCharsRegexp, ' ')

export const getParamValueAsString = (param: GcodeParamValue) => {
  const { value, keepEmpty = false } = param && typeof param === 'object' ? param : { value: param }

  if (typeof value === 'number' && !Number.isFinite(value)) {
    throw new RangeError(`Invalid G-code number: ${value}`)
  }

  if (!value && value !== 0) {
    return keepEmpty ? '' : null
  }

  return replaceControlChars(value.toString())
}

export const encodeGcodeParamValue = (value: string) => {
  value = replaceControlChars(value)

  if (quotableCharsRegexp.test(value)) {
    return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
  }

  return value
}

/**
 * Template tag for G-code, encoding every interpolated value. Interpolate whole string values
 * (`` X=${`a_${text}`} ``, not `X=a_${text}`), but numbers directly (`X=T${number}`). Join prebuilt
 * G-code and dynamic names with `+` instead of interpolating them.
 */
export const gcode = (strings: TemplateStringsArray, ...values: (string | number)[]) =>
  strings.reduce((result, part, index) => {
    const value = values[index - 1]

    if (typeof value === 'string') {
      return `${result}${encodeGcodeParamValue(value)}${part}`
    }

    if (!Number.isFinite(value)) {
      throw new RangeError(`Invalid G-code number after "${result}": ${value}`)
    }

    return `${result}${value}${part}`
  })

export const gcodeCommandBuilder = (
  commandName: string,
  params: Record<string, GcodeParamValue>
) => {
  commandName = commandName.toUpperCase()

  const basicGcodeCommand = isBasicGcodeCommand(commandName)
  const paramNameForRawGcodeCommand = getParamNameForRawGcodeCommand(commandName)

  const paramsString = paramNameForRawGcodeCommand
    ? getParamValueAsString(params[paramNameForRawGcodeCommand])
    : Object.entries(params)
        .map(([key, param]) => {
          key = key.toUpperCase()

          const value = getParamValueAsString(param)

          if (value === null) {
            return null
          }

          if (basicGcodeCommand) {
            return `${key}${value}`
          }

          return `${key}=${encodeGcodeParamValue(value)}`
        })
        .filter(Boolean)
        .join(' ')

  if (paramsString) {
    return `${commandName} ${paramsString}`
  }

  return commandName
}
