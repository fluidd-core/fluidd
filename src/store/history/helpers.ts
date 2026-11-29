const toJobIdSet = (jobs: readonly Moonraker.History.Job[]): Set<string> =>
  new Set(jobs.map(job => job.job_id))

export const selectMissingJobIds = (
  requestedJobIds: readonly string[],
  loadedJobs: readonly Moonraker.History.Job[],
  unresolvedJobIds: ReadonlySet<string>
): string[] => {
  const loadedJobIds = toJobIdSet(loadedJobs)

  return [...new Set(requestedJobIds)].filter(
    jobId => !loadedJobIds.has(jobId) && !unresolvedJobIds.has(jobId)
  )
}

export const shouldLoadAllHistory = (
  missingCount: number,
  allLoaded: boolean,
  chunkSize: number
): boolean => {
  return !allLoaded && missingCount >= chunkSize
}

export const isFullHistoryResponse = (limit: number | undefined, jobCount: number): boolean => {
  return limit === 0 || (limit != null && jobCount < limit)
}

export const partitionResolvedJobIds = (
  requestedJobIds: readonly string[],
  loadedJobs: readonly Moonraker.History.Job[]
): string[] => {
  const loadedJobIds = toJobIdSet(loadedJobs)

  return requestedJobIds.filter(jobId => loadedJobIds.has(jobId))
}
