// @vitest-environment jsdom
import { vi } from 'vitest'
import { Globals } from '@/globals'
import { mutations } from '../mutations'
import { createState } from '../state'
import type { InstanceConfig, UiSettings } from '../types'

const makeInstance = (overrides: Partial<InstanceConfig> = {}): InstanceConfig => ({
  apiUrl: 'http://printer1.local:7125',
  socketUrl: 'ws://printer1.local:7125/websocket',
  name: 'Voron 2.4',
  active: true,
  ...overrides
})

describe('config instance name mutations', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  describe('setInitInstances', () => {
    it('preserves an existing non-empty name when payload.name is omitted', () => {
      const existing = makeInstance({ name: 'Voron 2.4', active: false })
      localStorage.setItem(Globals.LOCAL_INSTANCES_STORAGE_KEY, JSON.stringify([existing]))

      const state = createState()
      mutations.setInitInstances(state, {
        apiUrl: existing.apiUrl,
        socketUrl: existing.socketUrl
      })

      expect(state.instances).toHaveLength(1)
      expect(state.instances[0]).toMatchObject({
        apiUrl: existing.apiUrl,
        active: true,
        name: 'Voron 2.4'
      })
    })

    it('updates an existing name when payload.name is provided', () => {
      const existing = makeInstance({ name: 'Old Name', active: false })
      localStorage.setItem(Globals.LOCAL_INSTANCES_STORAGE_KEY, JSON.stringify([existing]))

      const state = createState()
      mutations.setInitInstances(state, {
        apiUrl: existing.apiUrl,
        socketUrl: existing.socketUrl,
        name: 'New Name'
      })

      expect(state.instances[0].name).toBe('New Name')
    })

    it('repairs a missing or empty name on an existing instance with the default name', () => {
      const existing = {
        apiUrl: 'http://printer1.local:7125',
        socketUrl: 'ws://printer1.local:7125/websocket',
        active: false
      }
      localStorage.setItem(Globals.LOCAL_INSTANCES_STORAGE_KEY, JSON.stringify([existing]))

      const state = createState()
      mutations.setInitInstances(state, {
        apiUrl: existing.apiUrl,
        socketUrl: existing.socketUrl
      })

      expect(state.instances[0].name).toBe(Globals.APP_NAME)
    })

    it('uses payload.name for a newly added instance when provided', () => {
      const state = createState()
      mutations.setInitInstances(state, {
        apiUrl: 'http://printer2.local:7125',
        socketUrl: 'ws://printer2.local:7125/websocket',
        name: 'Prusa MK4'
      })

      expect(state.instances[0].name).toBe('Prusa MK4')
    })
  })

  describe('setUpdateInstanceName', () => {
    it('updates only the name without clobbering active or socketUrl', () => {
      const state = createState()
      state.instances = [
        makeInstance({ apiUrl: 'http://p1.local', name: 'fluidd', active: true }),
        makeInstance({ apiUrl: 'http://p2.local', name: 'fluidd', active: false })
      ]

      mutations.setUpdateInstanceName(state, {
        apiUrl: 'http://p1.local',
        name: 'Voron 2.4'
      })

      expect(state.instances[0]).toMatchObject({
        apiUrl: 'http://p1.local',
        socketUrl: 'ws://printer1.local:7125/websocket',
        active: true,
        name: 'Voron 2.4'
      })
      const saved = JSON.parse(
        localStorage.getItem(Globals.LOCAL_INSTANCES_STORAGE_KEY) || '[]'
      ) as InstanceConfig[]
      expect(saved[0].name).toBe('Voron 2.4')
    })

    it('preserves instances added in another tab when updating localStorage', () => {
      const p1 = makeInstance({ apiUrl: 'http://p1.local', name: 'fluidd', active: true })
      const p3 = makeInstance({ apiUrl: 'http://p3.local', name: 'Prusa XL', active: false })
      localStorage.setItem(Globals.LOCAL_INSTANCES_STORAGE_KEY, JSON.stringify([p1, p3]))

      const state = createState()
      state.instances = [{ ...p1 }]

      mutations.setUpdateInstanceName(state, {
        apiUrl: 'http://p1.local',
        name: 'Voron 2.4'
      })

      const saved = JSON.parse(
        localStorage.getItem(Globals.LOCAL_INSTANCES_STORAGE_KEY) || '[]'
      ) as InstanceConfig[]
      expect(saved).toHaveLength(2)
      expect(saved[0].name).toBe('Voron 2.4')
      expect(saved[1]).toMatchObject({ apiUrl: 'http://p3.local', name: 'Prusa XL' })
    })

    it('keeps the in-memory update when localStorage.setItem throws', () => {
      const state = createState()
      state.instances = [makeInstance({ apiUrl: 'http://p1.local', name: 'fluidd', active: true })]

      const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('QuotaExceededError')
      })

      try {
        expect(() =>
          mutations.setUpdateInstanceName(state, {
            apiUrl: 'http://p1.local',
            name: 'Voron 2.4'
          })
        ).not.toThrow()
        expect(state.instances[0].name).toBe('Voron 2.4')
      } finally {
        setItemSpy.mockRestore()
      }
    })
  })

  describe('setInitUiSettings', () => {
    it('merges loaded instanceName into uiSettings.general', () => {
      const state = createState()

      mutations.setInitUiSettings(state, {
        general: { instanceName: 'RatRig V-Core' } as UiSettings['general']
      })

      expect(state.uiSettings.general.instanceName).toBe('RatRig V-Core')
    })
  })
})
