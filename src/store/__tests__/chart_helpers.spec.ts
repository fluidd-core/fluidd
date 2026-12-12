import { updateKlipperCpuLoad, type CpuSample } from '../charts/klipper-cpu-load'

const setup = () => {
  let sample: CpuSample | null = null

  const update = (stats: Partial<Klipper.SystemStatsState>, eventtime?: number) => {
    const result = updateKlipperCpuLoad(sample, stats.cputime, eventtime)
    sample = result.sample

    return result.load
  }

  return { update }
}

describe('Klipper CPU load', () => {
  it.each([1, 6, 12])('normalizes the CPU time over a %s-second interval', interval => {
    const { update } = setup()

    expect(update({ cputime: 10 }, 100)).toBeNaN()
    expect(update({ cputime: 10 + interval * 0.25 }, 100 + interval)).toBe(25)
  })

  it('uses the sample timestamps instead of the browser clock', () => {
    const { update } = setup()

    update({ cputime: 288.281 }, 1010.4)
    expect(update({ cputime: 290.379 }, 1016.4)).toBeCloseTo(34.97, 2)
  })

  it('does not use a partial update without CPU time as a new sample', () => {
    const { update } = setup()

    update({ cputime: 10 }, 100)
    expect(update({ sysload: 1.5 })).toBeNaN()
    expect(update({ cputime: 11.5 }, 106)).toBe(25)
    expect(update({ memavail: 100 }, 107)).toBe(25)
    expect(update({ sysload: 2 }, 108)).toBe(25)
    expect(update({ cputime: 13 }, 112)).toBe(25)
  })

  it('allows genuine multi-core CPU usage above 100%', () => {
    const { update } = setup()

    update({ cputime: 10 }, 100)
    expect(update({ cputime: 19 }, 106)).toBe(150)
  })

  it('keeps invalid measurements distinct from missing CPU updates', () => {
    const { update } = setup()

    update({ cputime: 10 }, 100)
    expect(update({ cputime: 11.5 }, 106)).toBe(25)
    expect(update({ cputime: 12 }, 106)).toBeNaN()
    expect(update({ memavail: 100 }, 107)).toBeNaN()
    expect(update({ cputime: 13.5 }, 112)).toBe(25)
    expect(update({ cputime: 1 }, 118)).toBeNaN()
    expect(update({ sysload: 1 }, 119)).toBeNaN()
    expect(update({ cputime: 2.5 }, 124)).toBe(25)
  })

  it('handles a reset CPU counter', () => {
    const { update } = setup()

    update({ cputime: 100 }, 100)
    expect(update({ cputime: 1 }, 106)).toBeNaN()
    expect(update({ cputime: 2.5 }, 112)).toBe(25)
  })

  it('handles equal or decreasing timestamps', () => {
    const { update } = setup()

    update({ cputime: 10 }, 100)
    expect(update({ cputime: 10.1 }, 100)).toBeNaN()
    expect(update({ cputime: 10.2 }, 99)).toBeNaN()
    expect(update({ cputime: 11.7 }, 105)).toBeCloseTo(25)
  })

  it('does not calculate a rate across a subscription snapshot', () => {
    const { update } = setup()

    update({ cputime: 100 }, 100)
    expect(update({ cputime: 100.5 }, 102)).toBe(25)
    expect(update({ cputime: 101 })).toBeNaN()
    expect(update({ memavail: 100 })).toBeNaN()
    expect(update({ cputime: 102 }, 112)).toBeNaN()
    expect(update({ cputime: 103.5 }, 118)).toBe(25)
  })

  it('accepts zero as a valid CPU counter and timestamp', () => {
    const { update } = setup()

    update({ cputime: 0 }, 0)
    expect(update({ cputime: 0.5 }, 1)).toBe(50)
  })
})
