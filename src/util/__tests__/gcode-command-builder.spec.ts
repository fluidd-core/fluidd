import { gcodeCommandBuilder } from '../gcode-helpers'

describe('gcodeCommandBuilder', () => {
  it.each([
    [{ command: 'M117', params: { Message: '' } }, 'M117'],
    [{ command: 'M117', params: { Message: 'ab' } }, 'M117 ab'],
    [{ command: 'M117', params: { Message: { value: 'ab' } } }, 'M117 ab'],
    [{ command: 'M117', params: { Message: 'a\nM112' } }, 'M117 a M112'],
    [{ command: 'G1', params: {} }, 'G1'],
    [{ command: 'G1', params: { X: '' } }, 'G1'],
    [{ command: 'G1', params: { X: 10 } }, 'G1 X10'],
    [{ command: 'G1', params: { X: { value: 10 } } }, 'G1 X10'],
    [{ command: 'G1', params: { X: '1\nM112' } }, 'G1 X1 M112'],
    [{ command: 'TEST', params: {} }, 'TEST'],
    [{ command: 'TEST', params: { X: '' } }, 'TEST'],
    [{ command: 'TEST', params: { X: 'abc' } }, 'TEST X=abc'],
    [{ command: 'TEST', params: { X: 'a b c' } }, 'TEST X="a b c"'],
    [{ command: 'TEST', params: { X: ' a b c ' } }, 'TEST X=" a b c "'],
    [{ command: 'TEST', params: { X: "a'b'c" } }, 'TEST X="a\'b\'c"'],
    [{ command: 'TEST', params: { X: 'a"b"c' } }, 'TEST X="a\\"b\\"c"'],
    [{ command: 'TEST', params: { X: 'a#b#c' } }, 'TEST X="a#b#c"'],
    [{ command: 'TEST', params: { X: 'a;b;c' } }, 'TEST X="a;b;c"'],
    [{ command: 'TEST', params: { X: 'a=b=c' } }, 'TEST X="a=b=c"'],
    [{ command: 'TEST', params: { X: 'a\\b\\c' } }, 'TEST X="a\\\\b\\\\c"'],
    [{ command: 'TEST', params: { X: 'a\nM112' } }, 'TEST X="a M112"'],
    [{ command: 'TEST', params: { X: 'a b\r\nM112' } }, 'TEST X="a b M112"'],
    [{ command: 'TEST', params: { X: 'a\tb' } }, 'TEST X="a b"']
  ])('Expects params of "%s", to be %s', ({ command, params }, expected) => {
    expect(gcodeCommandBuilder(command, params)).toStrictEqual(expected)
  })

  it.each([
    [{ command: 'M117', params: { Message: { value: '', keepEmpty: true } } }, 'M117'],
    [{ command: 'G28', params: { X: { value: '', keepEmpty: true } } }, 'G28 X'],
    [{ command: 'TEST', params: { X: { value: '' } } }, 'TEST'],
    [{ command: 'TEST', params: { X: { value: '', keepEmpty: false } } }, 'TEST'],
    [{ command: 'TEST', params: { X: { value: '', keepEmpty: true } } }, 'TEST X='],
    [{ command: 'TEST', params: { X: { value: null, keepEmpty: true } } }, 'TEST X='],
    [{ command: 'TEST', params: { X: { value: 'a b', keepEmpty: true } } }, 'TEST X="a b"'],
    [
      { command: 'TEST', params: { X: { value: '', keepEmpty: true }, Y: false as const, Z: 1 } },
      'TEST X= Z=1'
    ]
  ])('Expects keepEmpty params of "%s", to be %s', ({ command, params }, expected) => {
    expect(gcodeCommandBuilder(command, params)).toStrictEqual(expected)
  })

  it.each([Number.NaN, Infinity, -Infinity])('throws on %s', value => {
    expect(() => gcodeCommandBuilder('TEST', { X: value })).toThrow(RangeError)
    expect(() => gcodeCommandBuilder('G1', { X: { value } })).toThrow(RangeError)
  })
})
