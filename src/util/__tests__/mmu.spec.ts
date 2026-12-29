import {
  mmuBufferArrows,
  mmuEffectiveConfig,
  mmuEndstopName,
  mmuSensorKey,
  SENSOR_ENTRY,
  SENSOR_EXIT,
  SENSOR_SHARED_EXIT
} from '@/util/mmu'

describe('mmuSensorKey', () => {
  it('prefers the v4 name', () => {
    const sensors = { mmu_entry: true, mmu_pre_gate: true, mmu_exit: false, mmu_gear: false }
    expect(mmuSensorKey(sensors, SENSOR_ENTRY)).toBe('mmu_entry')
    expect(mmuSensorKey(sensors, SENSOR_EXIT)).toBe('mmu_exit')
  })

  it('falls back to the v3 name', () => {
    const sensors = { mmu_pre_gate: true, mmu_gear: false, mmu_gate: null }
    expect(mmuSensorKey(sensors, SENSOR_ENTRY)).toBe('mmu_pre_gate')
    expect(mmuSensorKey(sensors, SENSOR_EXIT)).toBe('mmu_gear')
    expect(mmuSensorKey(sensors, SENSOR_SHARED_EXIT)).toBe('mmu_gate')
  })

  it('is undefined when missing', () => {
    expect(mmuSensorKey({ extruder: true }, SENSOR_EXIT)).toBeUndefined()
    expect(mmuSensorKey(undefined, SENSOR_EXIT)).toBeUndefined()
    expect(mmuSensorKey({ toolhead: true }, 'toolhead')).toBe('toolhead')
  })
})

describe('mmuEndstopName', () => {
  it.each([
    ['mmu_gate', 'mmu_shared_exit'],
    ['mmu_gear', 'mmu_exit'],
    ['mmu_pre_gate', 'mmu_entry'],
    ['mmu_shared_exit', 'mmu_shared_exit'],
    ['encoder', 'encoder'],
    ['extruder', 'extruder']
  ])('%s -> %s', (input, expected) => {
    expect(mmuEndstopName(input)).toBe(expected)
  })
})

describe('mmuEffectiveConfig', () => {
  it('reads the v3 mmu section', () => {
    const cfg = mmuEffectiveConfig(
      { mmu: { t_macro_color: 'slicer', gate_homing_endstop: 'mmu_gate' } },
      {},
      'unit0'
    )
    expect(cfg.t_macro_color).toBe('slicer')
    expect(cfg.gate_homing_endstop).toBe('mmu_gate')
  })

  it('merges the v4 sections of the given unit and overlays changes', () => {
    const settings = {
      mmu_parameters: { t_macro_color: 'slicer' },
      'mmu_unit_parameters unit0': { gate_homing_endstop: 'encoder', extruder_force_homing: 0 },
      'mmu_unit_parameters unit1': { gate_homing_endstop: 'mmu_exit', extruder_force_homing: 1 }
    }
    const changes = {
      mmu_parameters: { t_macro_color: 'allgates' },
      'mmu_unit_parameters unit1': { extruder_force_homing: 0 }
    }
    expect(mmuEffectiveConfig(settings, {}, 'unit0')).toMatchObject({
      t_macro_color: 'slicer',
      gate_homing_endstop: 'encoder'
    })
    expect(mmuEffectiveConfig(settings, changes, 'Unit1')).toEqual({
      t_macro_color: 'allgates',
      gate_homing_endstop: 'mmu_exit',
      extruder_force_homing: 0
    })
  })

  it('merges the toolhead section of the given unit', () => {
    const settings = {
      'mmu_unit unit0': { toolhead: 'Main' },
      'mmu_unit_parameters unit0': { gate_homing_endstop: 'encoder' },
      'mmu_toolhead main': { toolhead_extruder_to_nozzle: 72 },
      'mmu_toolhead other': { toolhead_extruder_to_nozzle: 50 }
    }
    expect(mmuEffectiveConfig(settings, {}, 'unit0')).toEqual({
      gate_homing_endstop: 'encoder',
      toolhead_extruder_to_nozzle: 72
    })
  })

  it('is empty without any section', () => {
    expect(mmuEffectiveConfig({}, {}, 'unit0')).toEqual({})
  })
})

describe('mmuBufferArrows', () => {
  it.each([
    [true, false, 'inactive', 'tension'],
    [false, true, 'inactive', 'compression'],
    [true, true, 'neutral', 'neutral'],
    [false, false, 'tension', ''],
    [null, null, 'tension', '']
  ])('follows the switches (%s, %s, %s)', (tension, compression, state, expected) => {
    expect(mmuBufferArrows(tension, compression, state)).toBe(expected)
  })

  it.each([
    ['tension', 'tension'],
    ['compressed', 'compression'],
    ['neutral', ''],
    ['inactive', '']
  ])('follows the %s state without switches', (state, expected) => {
    expect(mmuBufferArrows(undefined, undefined, state)).toBe(expected)
  })
})
