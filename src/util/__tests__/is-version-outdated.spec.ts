import isVersionOutdated from '../is-version-outdated'

describe('isVersionOutdated', () => {
  it.each([
    ['v0.11.0-257-ged66982b8', true],
    ['v0.12.0', true],
    ['v0.12.0-dirty', true],
    ['v0.12.0-0-g0123456', true],
    ['v0.12.0-99-g1a2b3c4', true],
    ['v0.12.0-386', true],
    ['v0.12.0-386-g1a2b3c4', true],
    ['v0.12.0-386-g1a2b3c4-dirty', true],
    ['v0.12.0-387', false],
    ['v0.12.0-387-gd45b9c92d', false],
    ['v0.12.0-387-gd45b9c92d-dirty', false],
    ['v0.12.0-1000-g1a2b3c4', false],
    ['v0.13.0', false],
    ['v0.13.0-0-g1a2b3c4', false],
    ['v2026.12.00-1-gd13618c6', false],
    ['1a2b3c4-dirty', false],
    ['?', false],
    ['', false]
  ])('compares "%s" with v0.12.0-387: %s', (version, expected) => {
    expect(isVersionOutdated(version, 'v0.12.0-387')).toBe(expected)
  })

  it.each([
    ['v0.12.0-600-g1a2b3c4', true],
    ['v2026.05.00-12-g1a2b3c4', true],
    ['v2026.06.00', true],
    ['v2026.06.00-2-g1a2b3c4', true],
    ['v2026.06.00-3-g1a2b3c4', false],
    ['v2026.06.01', false],
    ['v2026.10.00-0-g1a2b3c4', false],
    ['v2027.01.00', false]
  ])('compares "%s" with v2026.06.00-3: %s', (version, expected) => {
    expect(isVersionOutdated(version, 'v2026.06.00-3')).toBe(expected)
  })
})
