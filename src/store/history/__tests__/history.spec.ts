import {
  isFullHistoryResponse,
  partitionResolvedJobIds,
  selectMissingJobIds,
  shouldLoadAllHistory
} from '../helpers'

const makeJob = (
  jobId: string,
  filename: string,
  startTime: number,
  exists = true
): Moonraker.History.Job => ({
  job_id: jobId,
  filename,
  exists,
  end_time: startTime + 10,
  filament_used: 1,
  metadata: {
    modified: 100,
    size: 200,
    thumbnails: [{ relative_path: '.thumbs/cube.png', width: 32, height: 32, size: 120 }]
  },
  print_duration: 10,
  status: 'completed',
  start_time: startTime,
  total_duration: 10
})

describe('history store', () => {
  it('selects missing job IDs excluding duplicates, loaded jobs, and unresolved IDs', () => {
    const loaded = [makeJob('j1', 'a.gcode', 100)]
    const unresolved = new Set(['j2'])

    expect(selectMissingJobIds(['j1', 'j2', 'j3', 'j3', 'j4'], loaded, unresolved)).toEqual([
      'j3',
      'j4'
    ])
  })

  it('switches to full-history load only when not allLoaded and missing count meets threshold', () => {
    expect(shouldLoadAllHistory(49, false, 50)).toBe(false)
    expect(shouldLoadAllHistory(50, false, 50)).toBe(true)
    expect(shouldLoadAllHistory(200, true, 50)).toBe(false)
  })

  it('detects full-history responses by limit and count', () => {
    expect(isFullHistoryResponse(0, 500)).toBe(true)
    expect(isFullHistoryResponse(100, 42)).toBe(true)
    expect(isFullHistoryResponse(100, 100)).toBe(false)
    expect(isFullHistoryResponse(undefined, 42)).toBe(false)
  })

  it('partitions resolved job IDs after a full-history load', () => {
    const loaded = [makeJob('j1', 'a.gcode', 100), makeJob('j3', 'c.gcode', 300)]

    expect(partitionResolvedJobIds(['j1', 'j2', 'j3', 'j4'], loaded)).toEqual(['j1', 'j3'])
  })
})
