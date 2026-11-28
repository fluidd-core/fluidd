import type { HistoryItem } from '@/store/history/types'
import { toAppDirectoryEntry, toAppFileEntry } from '../helpers'

const getStringArray = (v: string) => v.split(';').map(s => s.trim())

describe('files/helpers', () => {
  describe('toAppDirectoryEntry / toAppFileEntry', () => {
    it('preserves item object identity for unchanged files when unrelated history updates', () => {
      const dir1 = Object.freeze({
        dirname: 'prints',
        modified: 10,
        size: 0,
        permissions: 'rw' as const
      })
      const file1 = Object.freeze({
        filename: 'a.gcode',
        modified: 100,
        size: 1000,
        permissions: 'rw' as const,
        job_id: 'job-1',
        filament_name: 'PLA;PETG'
      })
      const file2 = Object.freeze({
        filename: 'b.gcode',
        modified: 200,
        size: 2000,
        permissions: 'rw' as const,
        job_id: 'job-2'
      })

      const history1: HistoryItem = Object.freeze({
        job_id: 'job-1',
        exists: true,
        end_time: 10,
        filament_used: 1,
        filename: 'a.gcode',
        metadata: {},
        print_duration: 10,
        status: 'completed',
        start_time: 1,
        total_duration: 10
      })
      const history2: HistoryItem = Object.freeze({
        job_id: 'job-2',
        exists: true,
        end_time: 20,
        filament_used: 2,
        filename: 'b.gcode',
        metadata: {},
        print_duration: 20,
        status: 'completed',
        start_time: 2,
        total_duration: 20
      })

      const firstMap = new Map([
        ['job-1', history1],
        ['job-2', history2]
      ])

      const firstDir = toAppDirectoryEntry(dir1)
      const firstFile1 = toAppFileEntry(file1, '', firstMap, undefined, getStringArray)
      const firstFile2 = toAppFileEntry(file2, '', firstMap, undefined, getStringArray)

      const updatedHistory2: HistoryItem = Object.freeze({ ...history2, status: 'cancelled' })
      const secondMap = new Map([
        ['job-1', history1],
        ['job-2', updatedHistory2]
      ])

      const secondDir = toAppDirectoryEntry(dir1)
      const secondFile1 = toAppFileEntry(file1, '', secondMap, undefined, getStringArray)
      const secondFile2 = toAppFileEntry(file2, '', secondMap, undefined, getStringArray)

      expect(secondDir).toBe(firstDir)
      expect(secondFile1).toBe(firstFile1)
      expect(secondFile2).not.toBe(firstFile2)
      expect('filament_name' in secondFile1 && secondFile1.filament_name).toEqual(['PLA', 'PETG'])
    })

    it('attaches synthetic thumbnails for timelapse videos when matching .jpg exists', () => {
      const video = Object.freeze({
        filename: 'print.mp4',
        modified: 10,
        size: 100,
        permissions: 'rw' as const
      })
      const entry = toAppFileEntry(video, '', new Map(), new Set(['print.jpg']), getStringArray)

      expect(entry.thumbnails).toEqual([
        { height: 0, width: 0, size: 0, relative_path: 'print.jpg' }
      ])
    })
  })
})
