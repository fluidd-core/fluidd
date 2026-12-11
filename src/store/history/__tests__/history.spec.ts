import { toHistoryItem } from '../helpers'
import { mutations } from '../mutations'
import { createState } from '../state'

const getStringArray = (v: string) => v.split(';').map(s => s.trim())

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
  it('batch-upserts jobs in setUpdateHistoryJobs and clears unresolvedJobIds', () => {
    const state = createState()
    const job1 = makeJob('j1', 'a.gcode', 100)
    const job2 = makeJob('j2', 'b.gcode', 200)

    state.jobs = [Object.freeze(job1)]
    state.unresolvedJobIds.add('j1')
    state.unresolvedJobIds.add('j2')

    const updatedJob1 = { ...job1, status: 'cancelled' as const }

    mutations.setUpdateHistoryJobs(state, [updatedJob1, job2])

    expect(state.jobs).toHaveLength(2)
    expect(state.jobs[0].status).toBe('cancelled')
    expect(state.jobs[1].job_id).toBe('j2')
    expect(state.unresolvedJobIds.size).toBe(0)
  })

  it('caches transformed history items by job object reference', () => {
    const jobA = Object.freeze(makeJob('j1', 'a.gcode', 100))

    const first = toHistoryItem(jobA, getStringArray)
    const second = toHistoryItem(jobA, getStringArray)

    expect(second).toBe(first)
  })
})
