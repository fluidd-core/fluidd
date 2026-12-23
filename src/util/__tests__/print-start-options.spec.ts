import {
  getPrintStartOptions,
  getPrintStartOptionsGcode,
  type PrintStartOption
} from '../print-start-options'

describe('getPrintStartOptions', () => {
  it('returns no options for a missing or empty macro', () => {
    expect(getPrintStartOptions()).toEqual([])
    expect(getPrintStartOptions({})).toEqual([])
  })

  it('reads the current values and labels without changing the macro', () => {
    const variables = {
      leveling: 1,
      leveling_label: 'Enable bed leveling',
      timelapse: 0,
      timelapse_label: 'Record timelapse'
    }

    const options = getPrintStartOptions(variables)

    expect(options).toEqual([
      { name: 'leveling', label: 'Enable bed leveling', value: 1 },
      { name: 'timelapse', label: 'Record timelapse', value: 0 }
    ])

    options[0].value = 0

    expect(variables.leveling).toBe(1)
    expect(getPrintStartOptions(variables)[0].value).toBe(1)
  })

  it('ignores malformed labels, unsupported values and unsafe variable names', () => {
    expect(
      getPrintStartOptions({
        valid: 0,
        valid_label: ' Valid ',
        no_label: 1,
        blank: 0,
        blank_label: '  ',
        number: 2,
        number_label: 'Number',
        text: '1',
        text_label: 'Text',
        boolean: true,
        boolean_label: 'Boolean',
        bad: 1,
        bad_label: 2,
        'bad name': 1,
        'bad name_label': 'Bad name',
        'bad\nname': 1,
        'bad\nname_label': 'Bad name',
        orphan_label: 'Orphan',
        orphan_label_label: 'Orphan label'
      })
    ).toEqual([{ name: 'valid', label: 'Valid', value: 0 }])
  })
})

describe('getPrintStartOptionsGcode', () => {
  it('writes only selected variables and not labels', () => {
    const options: PrintStartOption[] = [
      { name: 'leveling', label: 'Enable bed leveling', value: 0 },
      { name: 'timelapse', label: 'Record timelapse', value: 1 }
    ]

    expect(getPrintStartOptionsGcode(options)).toBe(
      'SET_GCODE_VARIABLE MACRO=_VALUE_START_PRINT VARIABLE=leveling VALUE=0\n' +
        'SET_GCODE_VARIABLE MACRO=_VALUE_START_PRINT VARIABLE=timelapse VALUE=1'
    )
  })

  it('returns an empty script for no options', () => {
    expect(getPrintStartOptionsGcode([])).toBe('')
  })
})
