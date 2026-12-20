// @vitest-environment jsdom
import { Globals } from '@/globals'
import { mutations } from '../mutations'
import { createState } from '../state'
import type { ApiConfig, InstanceConfig } from '../types'

const makeInstance = (overrides: Partial<InstanceConfig> = {}): InstanceConfig => ({
  apiUrl: 'http://printer1.local:7125',
  socketUrl: 'ws://printer1.local:7125/websocket',
  name: 'Voron 2.4',
  active: true,
  ...overrides
})

const loadSaved = () =>
  JSON.parse(localStorage.getItem(Globals.LOCAL_INSTANCES_STORAGE_KEY) || '[]') as InstanceConfig[]

describe('config instance name mutations', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  describe('setInitInstances', () => {
    const initWith = (saved: Partial<InstanceConfig>, payload: Partial<ApiConfig> = {}) => {
      localStorage.setItem(Globals.LOCAL_INSTANCES_STORAGE_KEY, JSON.stringify([saved]))

      const state = createState()
      const { apiUrl, socketUrl } = makeInstance()
      mutations.setInitInstances(state, { apiUrl, socketUrl, ...payload })

      return state
    }

    it('preserves the saved name of an existing instance', () => {
      const state = initWith(makeInstance({ active: false }))

      expect(state.instances).toHaveLength(1)
      expect(state.instances[0]).toMatchObject({ active: true, name: 'Voron 2.4' })
      expect(loadSaved()[0].name).toBe('Voron 2.4')
    })

    it('does not rename an existing instance from payload.name', () => {
      const state = initWith(makeInstance({ active: false }), { name: 'Other' })

      expect(state.instances[0].name).toBe('Voron 2.4')
    })

    it('fills a missing name on an existing instance with the default name', () => {
      const { name: _, ...unnamed } = makeInstance({ active: false })
      const state = initWith(unnamed)

      expect(state.instances[0].name).toBe(Globals.APP_NAME)
    })
  })

  describe('setUpdateInstanceName', () => {
    it('updates only the name of the matching instance', () => {
      const state = createState()
      state.instances = [
        makeInstance({ apiUrl: 'http://p1.local', name: 'fluidd', active: true }),
        makeInstance({ apiUrl: 'http://p2.local', name: 'fluidd', active: false })
      ]

      mutations.setUpdateInstanceName(state, { apiUrl: 'http://p1.local', name: 'Voron 2.4' })

      expect(state.instances).toEqual([
        makeInstance({ apiUrl: 'http://p1.local', name: 'Voron 2.4', active: true }),
        makeInstance({ apiUrl: 'http://p2.local', name: 'fluidd', active: false })
      ])
      expect(loadSaved().map(instance => instance.name)).toEqual(['Voron 2.4', 'fluidd'])
    })
  })
})
