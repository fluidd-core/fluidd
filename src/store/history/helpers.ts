const INITIAL_LIST_WAIT_TIMEOUT_MS = 5000

let initialListPromise: Promise<unknown> | null = null

/**
 * Track the in-flight initial `server.history.list` request so `fetchMissingJobs`
 * can wait for it before querying individual jobs.
 */
export const trackInitialHistoryList = (request: Promise<unknown>): void => {
  const pending = request
    .catch(() => undefined)
    .finally(() => {
      if (initialListPromise === pending) {
        initialListPromise = null
      }
    })

  initialListPromise = pending
}

/**
 * Wait for any in-flight initial history list request to settle, up to `timeoutMs`.
 * On timeout, clears the tracked promise so subsequent calls do not wait again.
 */
export const awaitInitialHistoryList = async (
  timeoutMs = INITIAL_LIST_WAIT_TIMEOUT_MS
): Promise<void> => {
  const pending = initialListPromise
  if (!pending) {
    return
  }

  let timer: ReturnType<typeof setTimeout> | undefined

  try {
    await Promise.race([
      pending,
      new Promise<void>(resolve => {
        timer = setTimeout(() => {
          if (initialListPromise === pending) {
            initialListPromise = null
          }
          resolve()
        }, timeoutMs)
      })
    ])
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer)
    }
  }
}

/**
 * Clear any tracked initial history list request (e.g. on store reset).
 */
export const resetInitialHistoryList = (): void => {
  initialListPromise = null
}
