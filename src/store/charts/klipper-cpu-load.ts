export interface CpuSample {
  cputime: number
  eventtime: number
  load: number
}

export const updateKlipperCpuLoad = (
  previous: CpuSample | null,
  cputime?: number,
  eventtime?: number
): { sample: CpuSample | null; load: number } => {
  if (cputime == null) {
    return { sample: previous, load: previous?.load ?? NaN }
  }

  if (eventtime == null) {
    return { sample: null, load: NaN }
  }

  const load =
    previous == null || eventtime <= previous.eventtime || cputime < previous.cputime
      ? NaN
      : ((cputime - previous.cputime) / (eventtime - previous.eventtime)) * 100

  return { sample: { cputime, eventtime, load }, load }
}
