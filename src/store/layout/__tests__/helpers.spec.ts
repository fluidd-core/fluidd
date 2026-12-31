import { buildSpecificLayoutName } from '../helpers'

describe('buildSpecificLayoutName', () => {
  it('includes the active side tab id in the layout key', () => {
    expect(buildSpecificLayoutName('user', 'md', 'tab-uuid-1')).toBe(
      'dashboard-tab-tab-uuid-1-md-user'
    )
  })

  it('omits a side tab segment on the home dashboard', () => {
    expect(buildSpecificLayoutName('user', 'md', null)).toBe('dashboard-md-user')
  })

  it('includes the active side tab id in the no-user fallback', () => {
    expect(buildSpecificLayoutName(null, 'md', 'tab-uuid-1')).toBe('dashboard-tab-tab-uuid-1')
    expect(buildSpecificLayoutName(null, 'md', null)).toBe('dashboard')
  })

  it('encodes dots and percent signs in usernames', () => {
    expect(buildSpecificLayoutName('a.b%c', 'lg', 't1')).toBe('dashboard-tab-t1-lg-a%2Eb%25c')
  })
})
