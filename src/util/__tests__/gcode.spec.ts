import { gcode } from '../gcode-helpers'

describe('gcode', () => {
  it.each([
    [gcode`G28`, 'G28'],
    [gcode`SET_PIN PIN=${'fan'} VALUE=${0.5}`, 'SET_PIN PIN=fan VALUE=0.5'],
    [gcode`SET_PIN PIN=${'my fan'} VALUE=${0}`, 'SET_PIN PIN="my fan" VALUE=0'],
    [gcode`TEST X=${'a"b\\c'}`, 'TEST X="a\\"b\\\\c"'],
    [gcode`TEST X=${'a\nM112'}`, 'TEST X="a M112"'],
    [gcode`TEST X=${'\n'}`, 'TEST X=" "'],
    [gcode`TEST X=${"Joe's PLA"}`, 'TEST X="Joe\'s PLA"'],
    [gcode`TEST X=${'nan'}`, 'TEST X=nan'],
    [gcode`SET_SPOOL_ID LANE=${'lane1'} SPOOL_ID=${''}`, 'SET_SPOOL_ID LANE=lane1 SPOOL_ID='],
    [gcode`TEST X=${`a_${'b c'}`}`, 'TEST X="a_b c"'],
    [gcode`G91\nG1 X${10} F${600}`, 'G91\nG1 X10 F600']
  ])('builds %s', (result, expected) => {
    expect(result).toBe(expected)
  })

  it.each([Number.NaN, Infinity, -Infinity])('throws on %s', value => {
    expect(() => gcode`M104 S${value}`).toThrow(RangeError)
  })
})
