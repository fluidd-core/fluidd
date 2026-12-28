import type { AppUser } from '@/store/auth/types'
import { createState as createConfigState } from '@/store/config/state'
import type { RootState } from '@/store/types'
import { getters } from '../getters'
import { createState } from '../state'

const createRootState = (dashboardSideTabId: string | null, username = 'user'): RootState =>
  ({
    auth: {
      currentUser: { username } as AppUser
    },
    config: {
      ...createConfigState(),
      dashboardSideTabId
    }
  }) as RootState

describe('getSpecificLayoutName', () => {
  it('includes the active side tab id in the layout key', () => {
    const state = createState()
    const layoutGetter = getters.getSpecificLayoutName(state, {}, createRootState('tab-uuid-1'))

    expect(layoutGetter).toContain('tab-tab-uuid-1-')
  })

  it('omits a side tab segment on the home dashboard', () => {
    const state = createState()
    const layoutGetter = getters.getSpecificLayoutName(state, {}, createRootState(null))

    expect(layoutGetter).toMatch(/^dashboard-[^-]+-user$/)
    expect(layoutGetter).not.toContain('tab-')
  })

  it('includes the active side tab id in the no-user fallback', () => {
    const state = createState()
    const rootState = createRootState('tab-uuid-1')
    rootState.auth.currentUser = null

    expect(getters.getSpecificLayoutName(state, {}, rootState)).toBe('dashboard-tab-tab-uuid-1')

    const homeRootState = createRootState(null)
    homeRootState.auth.currentUser = null
    expect(getters.getSpecificLayoutName(state, {}, homeRootState)).toBe('dashboard')
  })
})
